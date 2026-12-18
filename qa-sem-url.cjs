// Simula o webhook no cenario que perdia a venda: aprovado, sem url e com
// utm_campaign que nao e slug de funil (virava o literal "perfectpay").
const fs = require("fs");
const path = require("path");
for (const linha of fs.readFileSync(path.join(__dirname, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const PEDIDO = "QA-SEM-URL-" + Date.now();

const corpo = {
  token: process.env.PERFECTPAY_WEBHOOK_TOKEN,
  code: PEDIDO,
  sale_status_enum: "2",
  sale_amount: 97,
  customer: { email: "sem-url@teste.local", full_name: "Fulano Teste" },
  product: { name: "Produto QA" },
  commission: [{ affiliation_type_enum: "5", affiliation_code: "PPA269L5", commission_amount: 40 }],
  // Sem metadata.url. utm_campaign proposital e inutil.
  metadata: { utm_campaign: "campanha-facebook-janeiro" },
};

(async () => {
  const r = await fetch("http://localhost:3005/api/webhooks/perfectpay", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  });
  console.log("POST webhook:", r.status, JSON.stringify(await r.json()));
  console.log("PEDIDO:", PEDIDO);
})();
