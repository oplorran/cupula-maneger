// Cria um afiliado de teste e confere a aplicação do código no gateway.
// Roda contra o banco de dev (mesmo .env.local do cupula-manager).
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

const CODIGO = "TESTEINSTA";
const CODIGO_PP = "PPATESTE1";

(async () => {
  const c = new Client({
    host: v.PGHOSTS, port: Number(v.PGPORT), database: v.PGDATABASE,
    user: v.PGUSER, password: v.PGPASSWORD,
  });
  await c.connect();
  await c.query(
    `INSERT INTO afiliados (nome, email, codigo, codigo_perfectpay)
     VALUES ('Afiliado Teste','afiliado.teste@exemplo.com',$1,$2)
     ON CONFLICT (email) DO UPDATE SET codigo = EXCLUDED.codigo, codigo_perfectpay = EXCLUDED.codigo_perfectpay`,
    [CODIGO, CODIGO_PP],
  );
  const r = await c.query(`SELECT codigo, codigo_perfectpay FROM afiliados WHERE codigo = $1`, [CODIGO]);
  console.log("afiliado de teste: " + JSON.stringify(r.rows[0]));
  await c.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
