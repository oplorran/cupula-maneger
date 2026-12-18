// Confere o resultado do webhook QA-SEM-URL: funil resolvido, log e fila.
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

(async () => {
  await c.connect();
  const v = await c.query(
    `SELECT pedido, funil, status, valor FROM vendas WHERE pedido LIKE 'QA-SEM-URL-%' ORDER BY id DESC LIMIT 1`,
  );
  console.log("--- venda gravada (funil deve ser 'insta', nao 'perfectpay') ---");
  console.log(v.rows);

  const pedido = v.rows[0] && v.rows[0].pedido;
  if (pedido) {
    const l = await c.query(
      "SELECT event_name, funnel, audiencia, event_source_url, fb_success, erro FROM capi_event_logs WHERE pedido = $1",
      [pedido],
    );
    console.log("--- log CAPI (deve existir, mesmo com falha) ---");
    console.log(l.rows);
    const f = await c.query(
      "SELECT event_name, tentativas, resolvido, ultimo_erro FROM capi_retentativas WHERE payload->>'pedido' = $1",
      [pedido],
    );
    console.log("--- fila de retentativa (deve ter 1 linha) ---");
    console.log(f.rows);
  }
  await c.end();
})().catch((e) => {
  console.log("ERRO", e.message);
  process.exit(1);
});
