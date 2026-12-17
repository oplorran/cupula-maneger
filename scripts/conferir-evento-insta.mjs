// Confere os últimos eventos gravados pela Cúpula (log da CAPI e leads).
// Só para inspeção local do teste do funil insta.
import { Client } from "pg";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const env = fs.readFileSync(path.join(AQUI, "..", ".env.local"), "utf8");
const v = {};
for (const l of env.split("\n")) {
  const m = l.match(/^([A-Z_]+)=(.*)$/);
  if (m) v[m[1]] = m[2].replace(/^'|'$/g, "");
}

(async () => {
  const c = new Client({
    host: v.PGHOSTS, port: Number(v.PGPORT), database: v.PGDATABASE,
    user: v.PGUSER, password: v.PGPASSWORD,
  });
  await c.connect();
  const eventos = await c.query(
    `SELECT event_name, event_id, funnel, funnel_language, audiencia, pixel_id, fb_success,
            substring(coalesce(erro,''), 1, 90) AS erro, criado_em
       FROM capi_event_logs WHERE funnel = 'insta' ORDER BY criado_em DESC LIMIT 5`,
  );
  const leads = await c.query(
    `SELECT email, phone, funil, funnel_language, fbc IS NOT NULL AS tem_fbc
       FROM leads WHERE funil = 'insta' ORDER BY criado_em DESC LIMIT 5`,
  );
  const fila = await c.query(`SELECT count(*)::int AS n FROM capi_retentativas WHERE resolvido = false`);
  const jornada = await c.query(
    `SELECT event, page_url FROM funnel_events WHERE funil = 'insta' ORDER BY criado_em DESC LIMIT 5`,
  );
  const pedidos = await c.query(
    `SELECT pedido, produto, valor FROM vendas WHERE funil = 'insta' ORDER BY criado_em DESC LIMIT 3`,
  );
  console.log("eventos capi:", JSON.stringify(eventos.rows, null, 1));
  console.log("leads:", JSON.stringify(leads.rows, null, 1));
  console.log("jornada:", JSON.stringify(jornada.rows, null, 1));
  console.log("vendas:", JSON.stringify(pedidos.rows, null, 1));
  console.log("na fila de retentativa:", fila.rows[0].n);
  await c.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
