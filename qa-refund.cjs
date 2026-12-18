// Regressao: refund depois de approved deve mudar status (terminal vence).
const fs = require("fs");
const path = require("path");
for (const linha of fs.readFileSync(path.join(__dirname, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const PEDIDO = "QA-REF-" + Date.now();
const enviar = (extra) =>
  fetch("http://localhost:3005/api/webhooks/perfectpay", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      token: process.env.PERFECTPAY_WEBHOOK_TOKEN,
      code: PEDIDO,
      customer: { email: "ref@teste.local" },
      product: { name: "Produto REF" },
      metadata: { utm_campaign: "insta" },
      ...extra,
    }),
  }).then((r) => r.status);

(async () => {
  await enviar({ sale_status_enum: "2", sale_amount: 90 });
  await new Promise((r) => setTimeout(r, 1200));
  await enviar({ sale_status_enum: "7" }); // refund
  console.log("PEDIDO:", PEDIDO);
})();
