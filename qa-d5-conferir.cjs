// Confere valor/comissao e a contagem de logs do pedido de QA.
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
const alvo = process.argv[2];
(async () => {
  await c.connect();
  console.log(
    (await c.query("SELECT pedido, status, valor, comissao FROM vendas WHERE pedido = $1", [alvo])).rows,
  );
  console.log(
    "logs de Purchase do pedido:",
    (await c.query("SELECT count(*)::int c FROM capi_event_logs WHERE pedido = $1 AND event_name = 'Purchase'", [alvo])).rows[0].c,
  );
  await c.end();
})().catch((e) => {
  console.log("ERRO", e.message);
  process.exit(1);
});
