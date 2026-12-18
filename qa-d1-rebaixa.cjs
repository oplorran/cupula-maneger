// Regressao: approved com valor e depois pending atrasado sem valor.
// Esperado: segue approved com 197.5 (o pending nao rebaixa nem zera).
const fs = require("fs");
const path = require("path");
for (const linha of fs.readFileSync(path.join(__dirname, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const PEDIDO = "QA-D1B-" + Date.now();
const enviar = (extra) =>
  fetch("http://localhost:3005/api/webhooks/perfectpay", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      token: process.env.PERFECTPAY_WEBHOOK_TOKEN,
      code: PEDIDO,
      customer: { email: "d1b@teste.local" },
      product: { name: "Produto D1B" },
      metadata: { utm_campaign: "insta" },
      ...extra,
    }),
  }).then((r) => r.status);

(async () => {
  await enviar({ sale_status_enum: "2", sale_amount: 197.5 });
  await new Promise((r) => setTimeout(r, 1200));
  await enviar({ sale_status_enum: "16" }); // pending atrasado, sem valor
  console.log("PEDIDO:", PEDIDO);
})();
