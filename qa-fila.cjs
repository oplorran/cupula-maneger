// Diagnostico: o que esta na fila de retentativa agora.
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
  const r = await c.query(
    "SELECT id, event_name, payload->>'pedido' AS pedido, tentativas, resolvido FROM capi_retentativas ORDER BY id",
  );
  console.log(r.rows);
  const d = await c.query(
    "SELECT payload->>'pedido' AS pedido, count(*)::int AS n FROM capi_retentativas GROUP BY 1 HAVING count(*) > 1",
  );
  console.log("duplicados:", d.rows);
  await c.end();
})().catch((e) => {
  console.log("ERRO", e.message);
  process.exit(1);
});
