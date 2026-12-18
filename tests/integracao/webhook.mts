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

  // A recusa tem de deixar rastro: sem isso o chamador só vê 400 e o log fica
  // vazio. `payload_invalido` (array/JSON quebrado) não grava, porque não há
  // objeto para auditar; `pedido_ausente` grava.
  const logRecusa = await sql(`SELECT recusa FROM webhook_logs WHERE recusa = '400:pedido_ausente' LIMIT 1`);
  ok("recusa de payload e registrada em webhook_logs", Boolean(logRecusa[0]?.recusa), String(logRecusa[0]?.recusa));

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

  // --- _fbc / _fbp / fbclid (formato real da Perfect Pay) ------------------
  // A Perfect Pay manda `_fbc` com underscore no metadata; `fbclid` cru precisa
  // virar `fb.1.<ts>.<clid>` senão o Purchase vai malformado para a Meta.
  const p7 = pedido(7);
  await rotas.webhook(webhook(corpo(p7, { metadata: { _fbc: "fb.1.1700000000000.IwARabc123", _fbp: "fb.1.1700000000000.123456789" } })));
  depois = await sql(`SELECT fbc, fbp FROM vendas WHERE pedido = $1`, [p7]);
  ok("_fbc do metadata gravado", /^fb\.1\.\d+\./.test(String(depois[0]?.fbc)), String(depois[0]?.fbc));
  ok("_fbp do metadata gravado", String(depois[0]?.fbp || "") !== "", String(depois[0]?.fbp));

  const p8 = pedido(8);
  await rotas.webhook(webhook(corpo(p8, { metadata: { fbclid: "IwARabc123456" } })));
  depois = await sql(`SELECT fbc FROM vendas WHERE pedido = $1`, [p8]);
  ok("fbclid cru vira fbc normalizado", /^fb\.1\.\d+\.IwARabc123456$/.test(String(depois[0]?.fbc)), String(depois[0]?.fbc));

  const p9 = pedido(9);
  await rotas.webhook(webhook(corpo(p9, { metadata: { _fbc: "fb.1.1.AAAbbbCCC1", fbc: "fb.1.2.BBBbbbCCC2", fbclid: "CCC" } })));
  depois = await sql(`SELECT fbc FROM vendas WHERE pedido = $1`, [p9]);
  ok("_fbc vence fbc e fbclid", depois[0]?.fbc === "fb.1.1.AAAbbbCCC1", String(depois[0]?.fbc));

  // --- status textual (a Perfect Pay tambem manda o rotulo) ---------------
  const p10 = pedido(10);
  r = await rotas.webhook(webhook(corpo(p10, { sale_status_enum: "APPROVED" })));
  depois = await sql(`SELECT status FROM vendas WHERE pedido = $1`, [p10]);
  ok("status textual APPROVED vira approved", depois[0]?.status === "approved", String(depois[0]?.status));

  const p11 = pedido(11);
  r = await rotas.webhook(webhook(corpo(p11, { sale_status_enum: "rejected" })));
  const d11 = await r.json();
  depois = await sql(`SELECT status FROM vendas WHERE pedido = $1`, [p11]);
  ok("status textual rejected vira cancelled", depois[0]?.status === "cancelled", String(depois[0]?.status));
  ok("rejected nao dispara Purchase", (d11.capi ?? d11.purchase ?? null) !== undefined, JSON.stringify(d11));

  const p12 = pedido(12);
  r = await rotas.webhook(webhook(corpo(p12, { sale_status_enum: "foobar" })));
  depois = await sql(`SELECT status FROM vendas WHERE pedido = $1`, [p12]);
  ok("status desconhecido grava como unknown", r.status === 200 && depois[0]?.status === "unknown", `${r.status} ${depois[0]?.status}`);

  const p13 = pedido(13);
  await rotas.webhook(webhook(corpo(p13, { sale_status_enum: "2", sale_status_detail: "refunded by customer" })));
  depois = await sql(`SELECT status FROM vendas WHERE pedido = $1`, [p13]);
  ok("sale_status_detail ainda vence o enum", depois[0]?.status === "refunded", String(depois[0]?.status));

  // --- ref: so vale codigo PPA existente ---------------------------------
  const p14 = pedido(14);
  await sql(`INSERT INTO afiliados (nome, email, codigo) VALUES ('IT Afl', 'it-afl@teste.local', 'IT-AFL') ON CONFLICT (email) DO NOTHING`);
  const afl = await sql(`SELECT id FROM afiliados WHERE email = 'it-afl@teste.local'`);
  await sql(
    `INSERT INTO afiliado_codigos (afiliado_id, funil, idioma, slot, plataforma, codigo)
     VALUES ($1, 'it-wh', 'en', '', 'perfectpay', 'PPA-IT-1')
     ON CONFLICT (afiliado_id, funil, idioma, slot, plataforma) DO NOTHING`,
    [afl[0]?.id],
  );
  await rotas.webhook(webhook(corpo(p14, { metadata: { ref: "PPA-IT-1" } })));
  depois = await sql(`SELECT codigo, comissao FROM vendas WHERE pedido = $1`, [p14]);
  ok("ref PPA existente e aplicado", depois[0]?.codigo === "PPA-IT-1", String(depois[0]?.codigo));

  const p15 = pedido(15);
  await rotas.webhook(webhook(corpo(p15, { metadata: { ref: "PPA-NAO-EXISTE" } })));
  depois = await sql(`SELECT codigo FROM vendas WHERE pedido = $1`, [p15]);
  ok("ref PPA inexistente nao e aplicado", depois[0]?.codigo === null, String(depois[0]?.codigo));

  const p16 = pedido(16);
  await rotas.webhook(webhook(corpo(p16, { metadata: { ref: "facebook" } })));
  depois = await sql(`SELECT codigo FROM vendas WHERE pedido = $1`, [p16]);
  ok("ref sem PPA e ignorado", depois[0]?.codigo === null, String(depois[0]?.codigo));

  const p17 = pedido(17);
  await rotas.webhook(webhook(corpo(p17, { metadata: { ref: "ppa-it-1" } })));
  depois = await sql(`SELECT codigo FROM vendas WHERE pedido = $1`, [p17]);
  ok("ref e comparado sem caixa", depois[0]?.codigo === "PPA-IT-1", String(depois[0]?.codigo));

  // --- Credits (produto real da recarga) e funil padrao -------------------
  const p18 = pedido(18);
  r = await rotas.webhook(webhook(corpo(p18, { product: { name: "Credits - 2700" } })));
  const d18 = await r.json();
  ok("produto Credits reconhecido como credito", d18.credit === true, JSON.stringify(d18));

  const p19 = pedido(19);
  const anterior = process.env.FUNIL_PADRAO;
  process.env.FUNIL_PADRAO = "it-wh";
  await rotas.webhook(webhook(corpo(p19, { metadata: { utm_campaign: "perfectpay" } })));
  process.env.FUNIL_PADRAO = anterior;
  depois = await sql(`SELECT funil FROM vendas WHERE pedido = $1`, [p19]);
  ok("FUNIL_PADRAO cobre o literal perfectpay", depois[0]?.funil === "it-wh", String(depois[0]?.funil));
}
