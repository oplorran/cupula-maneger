// Confere o pior caso: log gravado com "sem pixel" + evento na fila.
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
  const l = await c.query(
    "SELECT event_name, funnel, fb_success, erro FROM capi_event_logs WHERE pedido = $1",
    [alvo],
  );
  console.log("--- log CAPI (esperado: erro 'sem pixel') ---");
  console.log(l.rows);
  const f = await c.query(
    "SELECT event_name, tentativas, resolvido, ultimo_erro, proxima_em FROM capi_retentativas WHERE payload->>'pedido' = $1",
    [alvo],
  );
  console.log("--- fila (esperado: 1 linha, resolvido=false) ---");
  console.log(f.rows);
  await c.end();
})().catch((e) => {
  console.log("ERRO", e.message);
  process.exit(1);
});
