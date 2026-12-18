// Ciclo de recuperacao: cria o pixel que faltava e processa a fila.
// Esperado: o evento e reenviado, resolve, e a fila NAO fica com linha nova.
const fs = require("fs");
const path = require("path");
for (const linha of fs.readFileSync(path.join(__dirname, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const { Client } = require("pg");
const { createCipheriv, randomBytes, createHash } = require("crypto");

// Mesmo formato de lib/cripto.ts (v1.iv.dado.tag), para o resolver decifrar.
function cifrar(texto) {
  const chave = createHash("sha256").update(process.env.AUTH_SECRET || "").digest();
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chave, iv);
  const dado = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return `v1.${iv.toString("base64url")}.${dado.toString("base64url")}.${c.getAuthTag().toString("base64url")}`;
}

const c = new Client({
  host: (process.env.PGHOSTS || "127.0.0.1").split(",")[0],
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
});

(async () => {
  await c.connect();
  // Pixel de produtor do funil de teste. Token real nao importa para o teste
  // de fila: se a Meta recusar, o evento ao menos sai do limbo e registra log.
  await c.query(
    `INSERT INTO pixel_produtor (funil, idioma, pixel_id, pixel_token, nome)
     VALUES ('qa-pixel', 'en', $1, $2, 'QA fila')
     ON CONFLICT DO NOTHING`,
    ["1234567890123456", cifrar("token-de-teste-com-mais-de-20-caracteres")],
  );
  // Antecipa a fila para o cron pegar agora.
  await c.query(
    `UPDATE capi_retentativas SET proxima_em = now() - interval '1 minute'
      WHERE payload->>'pedido' = $1`,
    ["QA-SEM-PIXEL-1797556623299"],
  );
  await c.end();

  const r = await fetch("http://localhost:3005/api/cron/capi-retentativas", {
    headers: { "x-cron-token": process.env.CRON_TOKEN || "" },
  });
  console.log("cron:", r.status, JSON.stringify(await r.json().catch(() => ({}))));
})();
