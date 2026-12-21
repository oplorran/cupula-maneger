// Semeia o funil `insta` e os checkouts no banco para teste local.
// As senhas vêm do .env.local do cupula-manager (mesmo banco da aplicação).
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

const PLANOS = [
  ["iniciante", "https://pay.centerpag.com/DMY381319"],
  ["basico", "https://pay.centerpag.com/DNU381393"],
  ["standard", "https://pay.centerpag.com/DPV381394"],
  ["profissional", "https://pay.centerpag.com/DEB381395"],
  ["business", "https://pay.centerpag.com/DAN381396"],
  ["influenciador", "https://pay.centerpag.com/DEG381397"],
];

(async () => {
  const c = new Client({
    host: v.PGHOSTS, port: Number(v.PGPORT), database: v.PGDATABASE,
    user: v.PGUSER, password: v.PGPASSWORD,
  });
  await c.connect();
  await c.query(
    `INSERT INTO funis (id, nome, projeto, base_url) VALUES ('insta','Insta Boost','insta','http://localhost:3100')
     ON CONFLICT (id) DO UPDATE SET nome = EXCLUDED.nome`,
  );
  await c.query(
    `INSERT INTO funil_paginas (funil, caminho, nome, ordem) VALUES ('insta','index.html','Front',10)
     ON CONFLICT (funil, caminho) DO NOTHING`,
  );
  for (const [plano, link] of PLANOS) {
    await c.query(
      `INSERT INTO checkout_links (funil, idioma, produto, pagina, link) VALUES ('insta','pt',$1,'index.html',$2)
       ON CONFLICT (funil, idioma, produto) DO UPDATE SET link = EXCLUDED.link, pagina = EXCLUDED.pagina`,
      [plano, link],
    );
  }
  const r = await c.query(`SELECT produto FROM checkout_links WHERE funil = 'insta' ORDER BY produto`);
  console.log("funil insta + " + r.rowCount + " checkouts gravados");
  await c.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
