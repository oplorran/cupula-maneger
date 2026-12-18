import { NextResponse } from "next/server";
import { compraNoCapi, funilDoEvento } from "@/lib/capi";
import { sql, transaction } from "@/lib/db";
import { lerPedidoPerfect } from "@/lib/perfectpay";
import { codigoDeAfiliadoValido } from "@/lib/perfectpay-codigo";
import { enriquecimentoDoEmail } from "@/lib/enriquecimento";
import { hostDaUrl, hostDoCodigo } from "@/lib/pixel-resolver";
import { garantirSchema } from "@/lib/schema";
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
    // sem pixel. O host (da URL ou do código do afiliado) é o que aponta para
    // um funil cadastrado, então ele decide.
    const hostDaVenda = hostDaUrl(pedido.url || "") || (pedido.codigo ? await hostDoCodigo(pedido.codigo).catch(() => "") : "");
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
        return "duplicada";
      }

      await q(
        `INSERT INTO vendas (pedido, codigo, email, nome, telefone, produto, valor, comissao, moeda, status, evento, funil, idioma, url, fbc, fbp, payload)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::jsonb)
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
           payload = EXCLUDED.payload,
           atualizado_em = now()`,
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
          JSON.stringify(payload),
        ],
      );
      return "gravada";
    });

    if (decidir === "duplicada") {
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
          // IP de quem comprou: o do enriquecimento (navegador) vale mais que o
          // do proxy, que o RN014 já prefere evitar quando há melhor.
          clientIp: ip || enriquecido?.ip || undefined,
        });
      } catch (erro) {
        // A venda ja esta gravada: falha de CAPI nao pode derrubar o webhook
        // (a PerfectPay reentregaria e a venda voltaria). Loga e segue.
        console.error("[perfectpay] capi", erro instanceof Error ? erro.message : erro);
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
