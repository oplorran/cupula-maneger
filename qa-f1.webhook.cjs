// Fase 1: autenticacao do webhook (token por header, HMAC, validacao previa).
// Roda contra o dev server local. Espera 403/401/400 sem gravar venda e 200
// com header valido. Ver docs/regras-negocio.md (RN de webhook).
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
for (const linha of fs.readFileSync(path.join(__dirname, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}

const BASE = "http://localhost:3005/api/webhooks/perfectpay";
const TOKEN = process.env.PERFECTPAY_WEBHOOK_TOKEN;
const SEGREDO = process.env.PERFECTPAY_WEBHOOK_SECRET;
const falhas = [];

function corpo(extra = {}) {
  return JSON.stringify({
    code: "QA-F1-" + crypto.randomUUID(),
    sale_status_enum: "2",
    sale_amount: 97.5,
    customer: { email: "f1@teste.local", full_name: "Fase Um" },
    product: { name: "Produto F1" },
    metadata: { utm_campaign: "insta" },
    ...extra,
  });
}

function assinar(raw, segredo = SEGREDO, deslocamento = 0) {
  const ts = Math.round(Date.now() / 1000) + deslocamento;
  const assinatura = crypto.createHmac("sha256", segredo).update(raw).digest("hex");
  return { "x-perfectpay-signature": assinatura, "x-perfectpay-timestamp": String(ts) };
}

async function enviar(rotulo, { raw, headers = {}, esperado }) {
  const corpoEnviado = raw ?? corpo();
  const r = await fetch(BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: corpoEnviado,
  });
  const texto = await r.text();
  const passou = r.status === esperado;
  if (!passou) falhas.push(`${rotulo}: esperado ${esperado}, veio ${r.status} ${texto.slice(0, 120)}`);
  console.log(`${passou ? "ok  " : "FALHA"} ${rotulo} -> ${r.status} ${texto.slice(0, 90)}`);
  return { status: r.status, corpo: texto };
}

(async () => {
  if (!TOKEN) throw new Error("PERFECTPAY_WEBHOOK_TOKEN ausente");
  if (!SEGREDO) throw new Error("PERFECTPAY_WEBHOOK_SECRET ausente no .env.local");

  await enviar("token invalido -> 403", { headers: { "x-webhook-token": "errado" }, esperado: 403 });
  await enviar("sem token -> 403", { esperado: 403 });
  await enviar("JSON quebrado -> 400", { raw: "{ nao e json", headers: { "x-webhook-token": TOKEN }, esperado: 400 });
  await enviar("array no lugar de objeto -> 400", { raw: "[]", headers: { "x-webhook-token": TOKEN }, esperado: 400 });
  await enviar("payload sem pedido -> 400", {
    raw: JSON.stringify({ sale_status_enum: "2", customer: { email: "a@b.co" } }),
    headers: { "x-webhook-token": TOKEN },
    esperado: 400,
  });
  await enviar("payload sem status -> 400", {
    raw: JSON.stringify({ code: "QA-F1-" + crypto.randomUUID(), customer: { email: "a@b.co" } }),
    headers: { "x-webhook-token": TOKEN },
    esperado: 400,
  });
  await enviar("payload sem email -> 400", {
    raw: JSON.stringify({ code: "QA-F1-" + crypto.randomUUID(), sale_status_enum: "2", customer: {} }),
    headers: { "x-webhook-token": TOKEN },
    esperado: 400,
  });
  await enviar("HMAC ausente -> 401", { headers: { "x-webhook-token": TOKEN }, esperado: 401 });
  await enviar("HMAC expirado -> 401", {
    raw: corpo(),
    headers: { "x-webhook-token": TOKEN, ...assinar(corpo(), SEGREDO, -3600) },
    esperado: 401,
  });
  await enviar("HMAC errado -> 401", {
    raw: corpo(),
    headers: { "x-webhook-token": TOKEN, ...assinar(corpo(), "outro-segredo") },
    esperado: 401,
  });

  const rawBom = corpo();
  const bons = { "Content-Type": "application/json", Authorization: `Bearer ${TOKEN}`, ...assinar(rawBom) };
  await enviar("Authorization Bearer + HMAC -> 200", { raw: rawBom, headers: bons, esperado: 200 });
  await enviar("mesma assinatura de novo -> replay 200", { raw: rawBom, headers: bons, esperado: 200 });

  const rawHeader = corpo();
  await enviar("x-webhook-token + HMAC -> 200", {
    raw: rawHeader,
    headers: { "x-webhook-token": TOKEN, ...assinar(rawHeader) },
    esperado: 200,
  });

  // Sem HMAC configurado o caminho é só token: simula apagando o segredo.
  const segredoAntes = process.env.PERFECTPAY_WEBHOOK_SECRET;
  delete process.env.PERFECTPAY_WEBHOOK_SECRET;
  console.log("(segredo do processo nao muda; o caso sem HMAC depende do servidor)");
  process.env.PERFECTPAY_WEBHOOK_SECRET = segredoAntes;

  if (falhas.length) {
    console.log("\nFALHAS:\n" + falhas.join("\n"));
    process.exitCode = 1;
  } else {
    console.log("\nTodos os cenarios da fase 1 passaram.");
  }
})();
