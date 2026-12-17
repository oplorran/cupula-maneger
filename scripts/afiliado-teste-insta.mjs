// Cria um afiliado de teste e confere a aplicação do código no gateway.
// Roda contra o banco de dev (mesmo .env.local do cupula-manager).
//
// O cadastro não pede mais código: aqui o código é gravado no checkout, que é
// onde ele passou a pertencer.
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

const EMAIL = "afiliado.teste@exemplo.com";
const CODIGO_PP = "PPATESTE1";

(async () => {
  const c = new Client({
    host: v.PGHOSTS, port: Number(v.PGPORT), database: v.PGDATABASE,
    user: v.PGUSER, password: v.PGPASSWORD,
  });
  await c.connect();
  const u = await c.query(
    `INSERT INTO usuarios (email, senha_hash, papel, nome) VALUES ($1,'x','afiliado','Afiliado Teste')
     ON CONFLICT (email) DO UPDATE SET papel = 'afiliado' RETURNING id`,
    [EMAIL],
  );
  const a = await c.query(
    `INSERT INTO afiliados (nome, email, usuario_id) VALUES ('Afiliado Teste',$1,$2)
     ON CONFLICT (email) DO UPDATE SET usuario_id = EXCLUDED.usuario_id
     RETURNING id, codigo`,
    [EMAIL, u.rows[0].id],
  );
  const afiliadoId = a.rows[0].id;
  await c.query(`UPDATE afiliados SET codigo = 'AFF-' || lpad(id::text, 4, '0') WHERE id = $1 AND codigo IS NULL`, [afiliadoId]);
  // Código do checkout front, que é o produto dele.
  await c.query(
    `INSERT INTO afiliado_codigos (afiliado_id, funil, idioma, slot, plataforma, codigo)
     VALUES ($1,'insta','en','front','perfectpay',$2)
     ON CONFLICT (afiliado_id, funil, idioma, slot, plataforma) DO NOTHING`,
    [afiliadoId, CODIGO_PP],
  );
  console.log("afiliado de teste: " + JSON.stringify(a.rows[0]));
  await c.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
