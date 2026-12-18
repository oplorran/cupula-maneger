// Forca o pior caso: venda aprovada de um funil SEM pixel de produtor.
// O Purchase nao tem para onde ir; antes ele evaporava. Agora tem de ir
// para a fila de retentativa, para ser reenviado quando houver pixel.
const fs = require("fs");
const path = require("path");
for (const linha of fs.readFileSync(path.join(__dirname, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const { Client } = require("pg");
const c = new Client({
  host: (process.env.PGHOSTS || "127.0.0.1").split(",")[0],
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
});
const PEDIDO = "QA-SEM-PIXEL-" + Date.now();

(async () => {
  await c.connect();
  // Funil sem dominio e sem pixel de produtor: nenhuma fonte resolve.
  await c.query(
    `INSERT INTO funis (id, nome, projeto, base_url, ativo) VALUES ('qa-pixel', 'QA sem pixel', 'qa', 'https://x.test', true) ON CONFLICT (id) DO NOTHING`,
  );
  await c.end();

  const corpo = {
    token: process.env.PERFECTPAY_WEBHOOK_TOKEN,
    code: PEDIDO,
    sale_status_enum: "2",
    sale_amount: 50,
    customer: { email: "sem-pixel@teste.local", full_name: "Sem Pixel" },
    product: { name: "Produto QA" },
    metadata: { utm_campaign: "qa-pixel" },
  };
  const r = await fetch("http://localhost:3005/api/webhooks/perfectpay", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  });
  console.log("POST:", r.status, JSON.stringify(await r.json()));
  console.log("PEDIDO:", PEDIDO);
})();
