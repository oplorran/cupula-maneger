// Cadastra um pixel de sistema para o host local e confere a resolução.
// Serve só para o teste local: em produção o pixel vem do domínio do afiliado.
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

const HOST = process.env.HOST_TESTE || "localhost";
const PIXEL = process.env.PIXEL_TESTE || "2577004402764675";

(async () => {
  const c = new Client({
    host: v.PGHOSTS, port: Number(v.PGPORT), database: v.PGDATABASE,
    user: v.PGUSER, password: v.PGPASSWORD,
  });
  await c.connect();
  await c.query(
    `INSERT INTO dominios_sistema (host, status, pixel_id, pixel_token, funil)
     VALUES ($1, 'ativo', $2, $3, 'insta')
     ON CONFLICT (host) DO UPDATE SET pixel_id = EXCLUDED.pixel_id, pixel_token = EXCLUDED.pixel_token, funil = EXCLUDED.funil`,
    [HOST, PIXEL, process.env.TOKEN_TESTE || "token-de-teste-curto"],
  );
  const r = await c.query(`SELECT host, pixel_id FROM dominios_sistema WHERE host = $1`, [HOST]);
  console.log("dominio de teste: " + JSON.stringify(r.rows[0]));
  await c.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
