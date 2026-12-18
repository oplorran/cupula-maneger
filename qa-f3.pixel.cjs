// Fase 3: resolucao de pixel por status.
// Ativo resolve o pixel do dominio; pendente NAO resolve (cai no produtor).
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
for (const linha of fs.readFileSync(path.join(__dirname, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}

function psql(sql) {
  return execFileSync(
    "psql",
    ["-h", process.env.PGHOSTS, "-p", process.env.PGPORT || "5432", "-U", process.env.PGUSER, "-d", process.env.PGDATABASE, "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", `SET search_path TO public; ${sql}`],
    { env: { ...process.env, PGPASSWORD: process.env.PGPASSWORD }, encoding: "utf8" },
  ).trim();
}

const HOST_OK = "qa-f3-ativo.test";
const HOST_PEND = "qa-f3-pendente.test";

const falhas = [];
function checar(rotulo, condicao, detalhe = "") {
  if (condicao) console.log("ok   " + rotulo);
  else {
    falhas.push(rotulo + " " + detalhe);
    console.log("FALHA " + rotulo + " " + detalhe);
  }
}

(async () => {
  const { pixelDoHost } = await import("./lib/pixel-resolver.ts");
  const { garantirSchema } = await import("./lib/schema.ts");
  await garantirSchema();

  // limpeza previa
  psql(`DELETE FROM dominios_sistema WHERE host IN ('${HOST_OK}','${HOST_PEND}')`);

  // `pixel_token` cifrado: sem token o resolver devolve null, entao ciframos um
  // token qualquer com o mesmo AUTH_SECRET do ambiente.
  const { cifrar } = await import("./lib/cripto.ts");
  const tokenCifrado = cifrar("token-de-teste-para-qa-fase-3");

  psql(`INSERT INTO dominios_sistema (host, status, funil, pixel_id, pixel_token) VALUES
    ('${HOST_OK}', 'ativo', NULL, '1111111111111111', '${tokenCifrado}'),
    ('${HOST_PEND}', 'pendente', NULL, '2222222222222222', '${tokenCifrado}')`);

  const ativo = await pixelDoHost(HOST_OK);
  checar("dominio ativo resolve o pixel dele", ativo && ativo.id === "1111111111111111", "recebido=" + (ativo && ativo.id));

  const pendente = await pixelDoHost(HOST_PEND);
  checar("dominio pendente NAO resolve", pendente === null, "recebido=" + JSON.stringify(pendente));

  // Reativando, volta a resolver: prova que o filtro e so o status.
  psql(`UPDATE dominios_sistema SET status='ativo' WHERE host='${HOST_PEND}'`);
  const reativado = await pixelDoHost(HOST_PEND);
  checar("reativado volta a resolver", reativado && reativado.id === "2222222222222222", "recebido=" + (reativado && reativado.id));

  psql(`DELETE FROM dominios_sistema WHERE host IN ('${HOST_OK}','${HOST_PEND}')`);

  if (falhas.length) {
    console.log("\nFALHAS:\n" + falhas.join("\n"));
    process.exitCode = 1;
  } else console.log("\nFase 3 ok: pixel so de dominio ativo.");
})().catch((e) => {
  console.error(e.stderr || e.message);
  process.exitCode = 1;
});
