// Webhook: autenticacao, idempotencia e integridade da venda.
// Cada caso usa um pedido próprio: o schema é isolado, nada vaza.
const TOKEN = process.env.PERFECTPAY_WEBHOOK_TOKEN || "";

function corpo(pedido: string, extra: Record<string, unknown> = {}) {
  return {
    code: pedido,
    sale_status_enum: "2",
    sale_amount: 97.5,
    customer: { email: "webhook@teste.local", full_name: "Cliente Webhook" },
    product: { name: "Produto Webhook" },
    metadata: { utm_campaign: "insta", lang: "en" },
    ...extra,
  };
}

import type { Api } from "./_tipos.ts";

export async function casos({ ok, sql, webhook, rotas }: Api) {
  const pedido = (n: number) => `IT-WH-${Date.now()}-${n}`;

  if (!TOKEN) {
    ok("PERFECTPAY_WEBHOOK_TOKEN presente no ambiente", false, `env=${Object.keys(process.env).filter((k) => k.startsWith("PERFECT")).join(",") || "nenhuma"}`);
    return;
  }

  // --- autenticacao -------------------------------------------------------
  const p1 = pedido(1);
  let r = await rotas.webhook(webhook(corpo(p1), { token: "errado" }));
  ok("token invalido -> 403", r.status === 403, `veio ${r.status}`);

  r = await rotas.webhook(webhook(corpo(p1), { token: "" }));
  ok("sem token -> 403", r.status === 403, `veio ${r.status}`);

  r = await rotas.webhook(webhook(corpo(p1), { assinado: false }));
  ok("sem assinatura passa (HMAC opcional)", r.status === 200, `veio ${r.status}`);

  r = await rotas.webhook(webhook(corpo(p1), { headers: { "x-perfectpay-signature": "deadbeef" } }));
  ok("assinatura errada -> 401", r.status === 401, `veio ${r.status}`);

  const vencido = String(Math.round(Date.now() / 1000) - 4000);
  r = await rotas.webhook(
    new Request("http://local/api/webhooks/perfectpay", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-webhook-token": TOKEN,
        "x-perfectpay-signature": "a".repeat(64),
        "x-perfectpay-timestamp": vencido,
      },
      body: JSON.stringify(corpo(p1)),
    }),
  );
  ok("assinatura expirada recusada", r.status === 401 || r.status === 400, `veio ${r.status}`);

  // --- validacao minima ---------------------------------------------------
  for (const [rotulo, bruto] of [
    ["JSON quebrado -> 400", "{ nao e json"],
    ["array no lugar de objeto -> 400", "[]"],
    ["sem pedido -> 400", JSON.stringify({ sale_status_enum: "2", customer: { email: "a@b.co" } })],
    ["sem status -> 400", JSON.stringify({ code: "X", customer: { email: "a@b.co" } })],
    ["sem email -> 400", JSON.stringify({ code: "X", sale_status_enum: "2", customer: {} })],
  ]) {
    r = await rotas.webhook(webhook(bruto));
    ok(rotulo, r.status === 400, `veio ${r.status}`);
  }

  // --- venda aprovada -----------------------------------------------------
  const p2 = pedido(2);
  r = await rotas.webhook(webhook(corpo(p2)));
  ok("venda valida -> 200", r.status === 200, `veio ${r.status}`);
  const venda = await sql(`SELECT status, valor, funil FROM vendas WHERE pedido = $1`, [p2]);
  ok("venda gravada como approved", venda[0]?.status === "approved", JSON.stringify(venda[0]));
  ok("valor preservado", Number(venda[0]?.valor) === 97.5, String(venda[0]?.valor));

  // --- reentrega ----------------------------------------------------------
  // Copia identica chega com a mesma assinatura e vira replay (nem reprocessa).
  r = await rotas.webhook(webhook(corpo(p2)));
  const dup = await r.json();
  ok("reentrega identica -> replay", dup.replay === true, JSON.stringify(dup));
  const quantas = await sql(`SELECT count(*)::int AS n FROM vendas WHERE pedido = $1`, [p2]);
  ok("continua uma venda so", quantas[0].n === 1, String(quantas[0]?.n));

  // Corpo DIFERENTE (novo status) assinado de novo nao e replay: reprocessa a
  // mesma venda sem criar outra.
  r = await rotas.webhook(webhook(corpo(p2, { sale_status_enum: "7" })));
  const naoReplay = await r.json();
  ok("reentrega com corpo novo reprocessa", r.status === 200 && naoReplay.replay !== true, JSON.stringify(naoReplay));
  ok("corpo novo tambem nao duplica", (await sql(`SELECT count(*)::int AS n FROM vendas WHERE pedido = $1`, [p2]))[0].n === 1);

  // --- status terminal ----------------------------------------------------
  ok("refund aceito", r.status === 200, `veio ${r.status}`);
  let depois = await sql(`SELECT status FROM vendas WHERE pedido = $1`, [p2]);
  ok("refund vence approved", depois[0]?.status === "refunded", String(depois[0]?.status));

  // Pending atrasado não rebaixa venda já aprovada.
  const p3 = pedido(3);
  await rotas.webhook(webhook(corpo(p3)));
  await rotas.webhook(webhook(corpo(p3, { sale_status_enum: "1" })));
  depois = await sql(`SELECT status FROM vendas WHERE pedido = $1`, [p3]);
  ok("pending nao rebaixa approved", depois[0]?.status === "approved", String(depois[0]?.status));

  // --- valor zero ---------------------------------------------------------
  const p4 = pedido(4);
  await rotas.webhook(webhook(corpo(p4)));
  await rotas.webhook(webhook(corpo(p4, { sale_amount: 0 })));
  depois = await sql(`SELECT valor FROM vendas WHERE pedido = $1`, [p4]);
  ok("reentrega sem valor nao zera", Number(depois[0]?.valor) === 97.5, String(depois[0]?.valor));

  // --- funil pelo host, nao pelo utm_campaign -----------------------------
  const p5 = pedido(5);
  await sql(`INSERT INTO funis (id, nome, ativo, idiomas) VALUES ('it-wh', 'IT WH', true, 'en') ON CONFLICT (id) DO NOTHING`);
  await sql(
    `INSERT INTO dominios_sistema (host, funil, status) VALUES ('it-wh.test', 'it-wh', 'ativo')
     ON CONFLICT (host) DO UPDATE SET funil = EXCLUDED.funil`,
  );
  await rotas.webhook(
    webhook(corpo(p5, { metadata: { utm_campaign: "perfectpay", url: "https://it-wh.test/en/" } })),
  );
  depois = await sql(`SELECT funil FROM vendas WHERE pedido = $1`, [p5]);
  ok("funil vem do host, nao do utm_campaign", depois[0]?.funil === "it-wh", String(depois[0]?.funil));

  // --- venda de credito ---------------------------------------------------
  const p6 = pedido(6);
  r = await rotas.webhook(webhook(corpo(p6, { product: { name: "Recarga de creditos" } })));
  const d6 = await r.json();
  ok("venda de credito marcada", d6.credit === true, JSON.stringify(d6));
  depois = await sql(`SELECT comissao FROM vendas WHERE pedido = $1`, [p6]);
  ok("credito nao gera comissao", Number(depois[0]?.comissao) === 0, String(depois[0]?.comissao));
}
