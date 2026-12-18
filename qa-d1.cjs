// D1: N webhooks identicos em paralelo do mesmo pedido.
// Esperado: 1 gravada, as demais deduped, e UM unico Purchase.
const fs = require("fs");
const path = require("path");
for (const linha of fs.readFileSync(path.join(__dirname, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const PEDIDO = "QA-D1-" + Date.now();

const corpo = JSON.stringify({
  token: process.env.PERFECTPAY_WEBHOOK_TOKEN,
  code: PEDIDO,
  sale_status_enum: "2",
  sale_amount: 130,
  customer: { email: "d1@teste.local", full_name: "Corrida Teste" },
  product: { name: "Produto D1" },
  metadata: { utm_campaign: "insta" },
});

(async () => {
  const envios = Array.from({ length: 5 }, () =>
    fetch("http://localhost:3005/api/webhooks/perfectpay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: corpo,
    }).then(async (r) => `${r.status} ${JSON.stringify(await r.json())}`),
  );
  const r = await Promise.all(envios);
  r.forEach((x, i) => console.log(`${i + 1})`, x));
  console.log("PEDIDO:", PEDIDO);
})();
