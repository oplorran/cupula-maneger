// D5: aprovada com valor e depois reentrega aprovada SEM sale_amount.
// Esperado: valor/comissao preservados, sem novo Purchase.
const fs = require("fs");
const path = require("path");
for (const linha of fs.readFileSync(path.join(__dirname, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const PEDIDO = "QA-D5-" + Date.now();

const enviar = (extra) =>
  fetch("http://localhost:3005/api/webhooks/perfectpay", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      token: process.env.PERFECTPAY_WEBHOOK_TOKEN,
      code: PEDIDO,
      sale_status_enum: "2",
      customer: { email: "d5@teste.local", full_name: "Valor Teste" },
      product: { name: "Produto D5" },
      metadata: { utm_campaign: "insta" },
      ...extra,
    }),
  }).then(async (r) => console.log(r.status, JSON.stringify(await r.json())));

(async () => {
  console.log("1) pending COM valor 197.5 / comissao 80");
  await enviar({ sale_status_enum: "16", sale_amount: 197.5, commission: [{ affiliation_type_enum: "5", commission_amount: 80 }] });
  await new Promise((r) => setTimeout(r, 1500));
  console.log("2) approved SEM sale_amount (o caso que zerava a aprovada)");
  await enviar({});
  console.log("PEDIDO:", PEDIDO);
})();
