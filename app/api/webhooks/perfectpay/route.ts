import { NextResponse } from "next/server";
import { compraNoCapi, funilDoEvento } from "@/lib/capi";
import { mesclarUtmNoPayload, payloadTemUtm } from "@/lib/utm-venda";
import { recuperarUtmDaJornada } from "@/lib/utm-venda-recuperar";
import { sql, transaction } from "@/lib/db";
import { lerPedidoPerfect } from "@/lib/perfectpay";
import { codigoDeAfiliadoValido } from "@/lib/perfectpay-codigo";
import { enriquecimentoDoEmail } from "@/lib/enriquecimento";
import { resolverHostDaVenda } from "@/lib/visitor-dominio";
import { afiliadoDoCodigo } from "@/lib/pixel-resolver";
import { garantirSchema } from "@/lib/schema";
import { compraNoTikTok } from "@/lib/tiktok";
import {
  autenticarToken,
  ipDoCorpo,
  mascararRaw,
  validarPayload,
  verificarAssinatura,
} from "@/lib/webhook-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    status: "ok",
    message: "Webhook Perfect Pay. Envie POST com o JSON da transacao.",
    timestamp: new Date().toISOString(),
  });
}

/**
 * Ordem do POST: parse → token → validação → HMAC → registro → gravação.
 *
 * Nada é gravado antes de autenticar (antes, payload de qualquer um entrava em
 * `webhook_logs`, então a tabela era um alvo de escrita livre) e nada vira venda
 * antes de passar pela validação mínima (corpo vazio virava venda `unknown`
 * com pedido sintético). Recusa respondendo 400/401/403 faz a PerfectPay
 * reentregar em vez de o erro passar em silêncio.
 */
export async function POST(req: Request) {
  const raw = await req.text();

  let payload: Record<string, unknown>;
  try {
    const lido = raw ? JSON.parse(raw) : null;
    if (!lido || typeof lido !== "object" || Array.isArray(lido)) {
      return NextResponse.json({ error: "payload_invalido" }, { status: 400 });
    }
    payload = lido as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "json_invalido" }, { status: 400 });
  }

  // A recusa era invisível: acontece antes do log de auditoria, então um token
  // errado ou um payload sem pedido não deixava rastro nenhum e só restava
  // adivinhar. Passa a registrar `recusa` quando já existe corpo para auditar.
  const recusar = async (erro: string, status: number) => {
    try {
      await sql(
        `INSERT INTO webhook_logs (plataforma, raw, payload, headers, ip, recusa)
         VALUES ('perfectpay', $1, $2::jsonb, $3::jsonb, $4, $5)`,
        [
          mascararRaw(raw.slice(0, 200_000), payload),
          JSON.stringify(payload),
          JSON.stringify(Object.fromEntries(req.headers.entries())),
          ipDoCorpo(payload) || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || null,
          `${status}:${erro}`,
        ],
      );
    } catch (e) {
      console.error("[perfectpay] log recusa", e instanceof Error ? e.message : e);
    }
    return NextResponse.json({ error: erro }, { status });
  };

  const token = autenticarToken(req, payload);
  if (!token.ok) return recusar(token.erro, token.status);

  // Validação antes do HMAC: corpo malformado é erro do chamador (400), não
  // falha de credencial.
  const validacao = validarPayload(payload);
  if (!validacao.ok) return recusar(validacao.erro, 400);

  const assinatura = verificarAssinatura(req, raw, payload);
  if (!assinatura.ok) return recusar(assinatura.erro, assinatura.status);

  const ip = ipDoCorpo(payload) || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("cf-connecting-ip") || null;

  // Reentrega idêntica (mesma assinatura) dentro da janela: registra uma vez e
  // responde ok, senão o gateway fica reenviando o mesmo corpo indefinidamente.
  // Sem assinatura configurada a coluna fica nula e o índice parcial não vale,
  // então a checagem de replay só existe com HMAC ligado.
  let replay = false;
  try {
    const [log] = await sql<{ id: number }>(
      `INSERT INTO webhook_logs (plataforma, raw, payload, headers, ip, assinatura)
       VALUES ('perfectpay', $1, $2::jsonb, $3::jsonb, $4, $5)
       ON CONFLICT (assinatura) WHERE assinatura IS NOT NULL DO NOTHING
       RETURNING id`,
      [
        mascararRaw(raw.slice(0, 200_000), payload),
        raw ? JSON.stringify(payload) : null,
        JSON.stringify(Object.fromEntries(req.headers.entries())),
        ip,
        assinatura.assinatura,
      ],
    );
    // Linha não inserida = assinatura já registrada antes.
    replay = Boolean(assinatura.assinatura) && !log;
  } catch (erro) {
    // Log não é crítico para a venda: se falhar, segue (a PerfectPay não deve
    // perder a venda porque a tabela de auditoria está com problema).
    console.error("[perfectpay] log", erro instanceof Error ? erro.message : erro);
  }

  if (replay) return NextResponse.json({ ok: true, received: true, replay: true });

  const pedido = lerPedidoPerfect(payload);
  if (pedido.teste) return NextResponse.json({ ok: true, received: true, test: true });

  // O `ref` só vale se for código real da plataforma (RN025): ele define
  // afiliado, comissão e pixel. Sem código válido a venda segue como produtor.
  pedido.codigo = await codigoDeAfiliadoValido(pedido.codigo);

  try {
    await garantirSchema();

    // O funil que a PerfectPay manda vem do utm_campaign, que quase nunca é o
    // slug: gravar cru deixava a venda com um funil que não existe e o Purchase
    // sem pixel. O host é o que aponta para um funil cadastrado, então ele
    // decide — pela ordem da RN031: `sck` (domínio exato da visita) > URL
    // cadastrada > domínio do código do afiliado (mais antigo).
    // RN039: resolve o afiliado dono do código para a cadeia produto→pixel.
    const afiliadoId = pedido.codigo ? await afiliadoDoCodigo(pedido.codigo) : null;

    const resolucao = await resolverHostDaVenda({
      sck: pedido.sck,
      url: pedido.url,
      codigo: pedido.codigo,
    });
    const hostDaVenda = resolucao.host;
    if (resolucao.conflito) {
      console.warn(
        `[perfectpay] conflito sck x ref no pedido ${pedido.pedido}: sck=${pedido.sck} afiliado=${resolucao.afiliadoIdSck} ref=${pedido.codigo}`,
      );
    }
    // Ordem do funil (RN011): host > ref (já validado) > utm_campaign; o padrão
    // por env só entra sobre o literal "perfectpay", que não é slug e deixava a
    // venda num funil inexistente — logo sem pixel de produtor.
    const funilBruto = await funilDoEvento(pedido.funil, hostDaVenda);
    const funilPadrao = String(process.env.FUNIL_PADRAO || "").trim().toLowerCase();
    const funil = funilBruto === "perfectpay" && funilPadrao ? funilPadrao : funilBruto;

    // O metadata da PerfectPay quase nunca traz fbc/fbp; o navegador do
    // comprador (upsell) trouxe. Sem isso o Purchase sai cego — e o dado
    // precisa existir antes da gravação, para a venda já nascer com ele.
    const enriquecido = pedido.email ? await enriquecimentoDoEmail(pedido.email).catch(() => null) : null;

    // UTM recuperada entra só no payload gravado da venda. Não realimenta
    // código, funil, idioma nem pixel: isso continua saindo do webhook original.
    let payloadVenda: Record<string, unknown> = payload;
    if (!payloadTemUtm(payload) && pedido.sck) {
      const utmJornada = await recuperarUtmDaJornada(pedido.sck, funil).catch(() => null);
      if (utmJornada) payloadVenda = mesclarUtmNoPayload(payload, utmJornada);
    }

    // Idempotência e gravação na MESMA transação, com o pedido travado.
    // Antes o "já aprovada?" era um SELECT solto antes do INSERT: dois POSTs
    // simultâneos da mesma venda passavam os dois e ambos chamavam a CAPI.
    // O `ON CONFLICT` salvava a linha, mas não a duplicidade do Purchase.
    const decidir = await transaction(async (q) => {
      const anterior = await q<{ status: string }>(
        `SELECT status FROM vendas WHERE pedido = $1 FOR UPDATE`,
        [pedido.pedido],
      ); { /* Reentrega de venda já aprovada: não grava de novo nem dispara Purchase. */ }
      if (pedido.status === "approved" && anterior[0]?.status === "approved") {
        return { estado: "duplicada", host: "", origem: "", statusNoVinculo: "" };
      }

      const [gravada] = await q<{ host_pixel: string | null; host_origem: string | null }>(
        `INSERT INTO vendas (pedido, codigo, email, nome, telefone, produto, valor, comissao, moeda, status, evento, funil, idioma, url, fbc, fbp, host_pixel, host_origem, sck, product_code, payload)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21::jsonb)
         ON CONFLICT (pedido) DO UPDATE SET
           -- A PerfectPay reentrega: um 'pending' atrasado chegando depois de um
           -- 'approved' rebaixava a venda e ela saía do faturamento. Status
           -- terminal (reembolso/chargeback) nunca volta; pending não derruba aprovada.
           status = CASE
             WHEN vendas.status IN ('refunded', 'chargeback') THEN vendas.status
             WHEN EXCLUDED.status IN ('pending', 'abandoned', 'unknown') AND vendas.status = 'approved' THEN vendas.status
             ELSE EXCLUDED.status
           END,
           -- Reentrega sem sale_amount zerava o valor de uma venda aprovada e
           -- ela saía do faturamento; o status ficava 'approved' valendo 0.
           -- Só sobrescreve com valor que veio; 0 continua valendo se veio 0.
           valor = CASE WHEN EXCLUDED.valor > 0 THEN EXCLUDED.valor ELSE COALESCE(vendas.valor, 0) END,
           comissao = CASE WHEN EXCLUDED.comissao > 0 THEN EXCLUDED.comissao ELSE COALESCE(vendas.comissao, 0) END,
           codigo = COALESCE(EXCLUDED.codigo, vendas.codigo),
           email = COALESCE(EXCLUDED.email, vendas.email),
           nome = COALESCE(EXCLUDED.nome, vendas.nome),
           telefone = COALESCE(EXCLUDED.telefone, vendas.telefone),
           evento = EXCLUDED.evento,
           produto = EXCLUDED.produto,
           fbc = COALESCE(EXCLUDED.fbc, vendas.fbc),
           fbp = COALESCE(EXCLUDED.fbp, vendas.fbp),
           -- RN035: o host do pixel só sobe de precedência (codigo -> url -> sck)
           -- e nunca é rebaixado por uma reentrega pobre. Depois de uma
           -- tentativa de Purchase, fica imutável — reenvio/retentativa usam o
           -- mesmo pixel, sem dupla contagem em datasets diferentes.
           host_pixel = CASE
             WHEN vendas.host_pixel IS NULL THEN COALESCE(EXCLUDED.host_pixel, vendas.host_pixel)
             WHEN EXCLUDED.host_pixel IS NULL THEN vendas.host_pixel
             WHEN EXISTS (
               SELECT 1 FROM capi_event_logs c
                WHERE c.pedido = vendas.pedido AND c.event_name = 'Purchase'
             ) THEN vendas.host_pixel
             WHEN vendas.host_origem = 'sck' THEN vendas.host_pixel
             WHEN EXCLUDED.host_origem = 'sck' THEN EXCLUDED.host_pixel
             WHEN vendas.host_origem = 'codigo' AND EXCLUDED.host_origem = 'url' THEN EXCLUDED.host_pixel
             ELSE vendas.host_pixel
           END,
           host_origem = CASE
             WHEN vendas.host_pixel IS NULL THEN COALESCE(EXCLUDED.host_origem, vendas.host_origem)
             WHEN EXCLUDED.host_pixel IS NULL THEN vendas.host_origem
             WHEN EXISTS (
               SELECT 1 FROM capi_event_logs c
                WHERE c.pedido = vendas.pedido AND c.event_name = 'Purchase'
             ) THEN vendas.host_origem
             WHEN vendas.host_origem = 'sck' THEN vendas.host_origem
             WHEN EXCLUDED.host_origem = 'sck' THEN EXCLUDED.host_origem
             WHEN vendas.host_origem = 'codigo' AND EXCLUDED.host_origem = 'url' THEN EXCLUDED.host_origem
             ELSE vendas.host_origem
           END,
           sck = COALESCE(EXCLUDED.sck, vendas.sck),
           product_code = COALESCE(EXCLUDED.product_code, vendas.product_code),
           payload = CASE
             WHEN COALESCE(EXCLUDED.payload #>> '{metadata,utm_source}', EXCLUDED.payload #>> '{utm_source}', '') = ''
              AND COALESCE(vendas.payload #>> '{metadata,utm_source}', vendas.payload #>> '{utm_source}', '') <> ''
             THEN vendas.payload
             ELSE EXCLUDED.payload
           END,
           atualizado_em = now()
         RETURNING host_pixel, host_origem`,
        [
          pedido.pedido,
          pedido.credito ? null : pedido.codigo || null,
          pedido.email,
          pedido.nome,
          pedido.telefone,
          pedido.produto,
          pedido.valor,
          pedido.credito ? 0 : pedido.comissao,
          pedido.moeda,
          pedido.status,
          `perfectpay:${pedido.status}`,
          funil,
          pedido.idioma,
          pedido.url,
          pedido.fbc || enriquecido?.fbc || null,
          pedido.fbp || enriquecido?.fbp || null,
          hostDaVenda || null,
          resolucao.origem || null,
          pedido.sck || null,
          pedido.productCode || null,
          JSON.stringify(payloadVenda),
        ],
      );
      return {
        estado: "gravada",
        host: gravada?.host_pixel || "",
        origem: gravada?.host_origem || "",
        statusNoVinculo: resolucao.origem === "sck" ? resolucao.statusNoVinculo : "",
      };
    });

    if (decidir.estado === "duplicada") {
      return NextResponse.json({ ok: true, received: true, deduped: true });
    }

    if (!pedido.credito && pedido.status === "approved" && pedido.email) {
      const fbc = pedido.fbc || enriquecido?.fbc || null;
      const fbp = pedido.fbp || enriquecido?.fbp || null;
      // `await` no lugar de `void`: sem isso a falha da CAPI caia no limbo — a
      // venda ja estava gravada e ninguem ficava sabendo que o Purchase nao saiu.
      try {
        await compraNoCapi({
          email: pedido.email,
          phone: pedido.telefone,
          nome: pedido.nome,
          valor: pedido.valor,
          moeda: pedido.moeda,
          produto: pedido.produto,
          pedido: pedido.pedido,
          fbc,
          fbp,
          funil,
          idioma: pedido.idioma,
          url: pedido.url,
          afiliado: Boolean(pedido.codigo),
          codigo: pedido.codigo,
          // RN039: pixel por produto — prioridade máxima.
          productCode: pedido.productCode || undefined,
          afiliadoId: afiliadoId || undefined,
          // Host já resolvido e persistido (RN031/RN035): fallback quando não
          // há pixel_produto. O CAPI não recalcula por conta própria.
          host: decidir.host || undefined,
          statusNoVinculo: decidir.statusNoVinculo || undefined,
          // IP de quem comprou: o do enriquecimento (navegador) vale mais que o
          // do proxy, que o RN014 já prefere evitar quando há melhor.
          clientIp: ip || enriquecido?.ip || undefined,
        });
      } catch (erro) {
        // A venda ja esta gravada: falha de CAPI nao pode derrubar o webhook
        // (a PerfectPay reentregaria e a venda voltaria). Loga e segue.
        console.error("[perfectpay] capi", erro instanceof Error ? erro.message : erro);
      }
      try {
        await compraNoTikTok({
          email: pedido.email,
          phone: pedido.telefone,
          valor: pedido.valor,
          moeda: pedido.moeda,
          produto: pedido.produto,
          pedido: pedido.pedido,
          url: pedido.url,
          host: decidir.host || undefined,
          funil,
          idioma: pedido.idioma,
          codigo: pedido.codigo,
          clientIp: ip || enriquecido?.ip || undefined,
        });
      } catch (erro) {
        console.error("[perfectpay] tiktok", erro instanceof Error ? erro.message : erro);
      }
    }

    if (pedido.credito) {
      return NextResponse.json({ ok: true, received: true, credit: true, status: pedido.status });
    }
    return NextResponse.json({ ok: true, received: true, status: pedido.status });
  } catch (erro) {
    console.error("[perfectpay]", erro instanceof Error ? erro.message : erro);
    return NextResponse.json({ ok: false, received: false, error: "banco" }, { status: 503 });
  }
}
