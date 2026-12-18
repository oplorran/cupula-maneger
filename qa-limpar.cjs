// Limpeza dos dados de QA criados nesta rodada.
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
  const pedidos = (await c.query("SELECT pedido FROM vendas WHERE pedido LIKE 'QA-%'")).rows.map((r) => r.pedido);
  if (pedidos.length) {
    await c.query("DELETE FROM capi_event_logs WHERE pedido = ANY($1)", [pedidos]);
    await c.query("DELETE FROM capi_retentativas WHERE payload->>'pedido' = ANY($1)", [pedidos]);
    await c.query("DELETE FROM webhook_logs WHERE payload->>'code' = ANY($1)", [pedidos]);
    await c.query("DELETE FROM vendas WHERE pedido = ANY($1)", [pedidos]);
  }
  await c.query("DELETE FROM pixel_produtor WHERE funil = 'qa-pixel'");
  await c.query("DELETE FROM dominios_sistema WHERE funil = 'qa-pixel'");
  await c.query("DELETE FROM funis WHERE id = 'qa-pixel'");
  const r = await c.query("SELECT count(*)::int c FROM capi_retentativas");
  console.log("removidos:", pedidos.length, "| fila restante:", r.rows[0].c);
  await c.end();
})().catch((e) => {
  console.log("ERRO", e.message);
  process.exit(1);
});
