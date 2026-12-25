import { NextResponse } from "next/server";
import { compraNoCapi } from "@/lib/capi";
import { sql } from "@/lib/db";
import { afiliadoDoCodigo } from "@/lib/pixel-resolver";
import { ehCredito } from "@/lib/perfectpay";
import {
  contarAcesso,
  guardarEnriquecimento,
  normalizarFbc,
  normalizarFbp,
  repassarParaVendas,
} from "@/lib/enriquecimento";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Enriquecimento do Purchase pelo navegador do comprador.
 *
 * O upsell roda logo apos o checkout, no mesmo navegador: e a unica chance de
 * pegar `_fbc`/`_fbp` sem eles, o Purchase sai cego. A rota e publica (o
 * comprador nao tem sessao), por isso: so aceita e-mail + pelo menos um
 * identificador, valida o formato e freia por IP.
 *
 * Se o Purchase daquele pedido ja foi gravado SEM fbc, reenvia com o mesmo
 * `event_id` (o pedido): a Meta deduplica por `(event_name, event_id)`, entao
 * corrigir a correspondencia nao duplica a compra no Gerenciador.
 */
export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "local";
  if (!contarAcesso(ip)) {
    return NextResponse.json({ ok: false, motivo: "limite" }, { status: 429 });
  }

  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const email = String(b.email || "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return NextResponse.json({ ok: false, motivo: "email" }, { status: 400 });
  }

  const fbc = normalizarFbc(String(b.fbc || ""));
  const fbp = normalizarFbp(String(b.fbp || ""));
  const visitorId = String(b.visitorId || b.visitor_id || "").trim() || null;
  if (!fbc && !fbp && !visitorId) {
    return NextResponse.json({ ok: true, atualizadas: 0, motivo: "sem_dados" });
  }

  const userAgent = String(b.userAgent || "").trim() || req.headers.get("user-agent") || null;

  try {
    await garantirSchema();
    await guardarEnriquecimento(email, { fbc, fbp, visitorId, ip: ip === "local" ? null : ip, userAgent });
    const atualizadas = await repassarParaVendas(email);

    // Reenvio: Purchase que saiu sem fbc ou sem fbp, quando o navegador agora
    // tem o identificador. A Meta deduplica por (event_name, event_id).
    let reenviadas = 0;
    if (fbc || fbp) {
      const pendentes = await sql<{
        pedido: string;
        email: string;
        telefone: string | null;
        nome: string | null;
        valor: number | null;
        moeda: string | null;
        produto: string | null;
        funil: string | null;
        idioma: string | null;
        url: string | null;
        codigo: string | null;
        host_pixel: string | null;
        product_code: string | null;
        fbc: string | null;
        fbp: string | null;
      }>(
        `SELECT v.pedido, v.email, v.telefone, v.nome, v.valor, v.moeda, v.produto, v.funil, v.idioma, v.url, v.codigo, v.product_code, v.fbc, v.fbp,
                COALESCE(
                  v.host_pixel,
                  (SELECT CASE WHEN vd.status_no_vinculo = 'ativo' THEN vd.host END
                     FROM visitor_dominios vd
                    WHERE vd.visitor_id = $2
                      AND vd.criado_em >= now() - interval '30 days'
                    LIMIT 1)
                ) AS host_pixel
           FROM vendas v
          WHERE lower(v.email) = $1
            AND v.status = 'approved'
            AND v.criado_em >= now() - interval '24 hours'
            AND (
              ($3::boolean AND NOT EXISTS (
                SELECT 1 FROM capi_event_logs c
                 WHERE c.pedido = v.pedido
                   AND c.event_name = 'Purchase'
                   AND c.fbc IS NOT NULL
              ))
              OR
              ($4::boolean AND NOT EXISTS (
                SELECT 1 FROM capi_event_logs c
                 WHERE c.pedido = v.pedido
                   AND c.event_name = 'Purchase'
                   AND c.fbp IS NOT NULL
              ))
            )
          ORDER BY v.criado_em DESC
          LIMIT 3`,
        [email, visitorId || "", Boolean(fbc), Boolean(fbp)],
      );
      for (const v of pendentes) {
        if (ehCredito(v.produto || "", null, v.product_code)) continue;
        try {
          await compraNoCapi({
            email: v.email,
            phone: v.telefone,
            nome: v.nome,
            valor: Number(v.valor) || 0,
            moeda: v.moeda || "BRL",
            produto: v.produto || "",
            pedido: v.pedido,
            fbc: fbc || v.fbc,
            fbp: fbp || v.fbp,
            funil: v.funil || "",
            idioma: v.idioma || undefined,
            url: v.url,
            afiliado: Boolean(v.codigo),
            codigo: v.codigo,
            // RN039: pixel por produto — prioridade máxima no reenvio também.
            productCode: v.product_code || undefined,
            afiliadoId: v.codigo ? await afiliadoDoCodigo(v.codigo) : undefined,
            // RN035: reusa o host que já decidiu o Purchase original, para o
            // reenvio não cair em outro pixel do mesmo afiliado.
            host: v.host_pixel || undefined,
            clientIp: ip === "local" ? undefined : ip,
          });
          reenviadas++;
        } catch (erro) {
          // A rota não pode falhar por causa do reenvio: o enriquecimento já
          // está gravado e o Purchase entra na fila de retentativa por dentro.
          console.error("[enrich-purchase] reenvio", erro instanceof Error ? erro.message : erro);
        }
      }
    }

    return NextResponse.json({ ok: true, atualizadas, reenviadas });
  } catch (erro) {
    console.error("[enrich-purchase]", erro instanceof Error ? erro.message : erro);
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
