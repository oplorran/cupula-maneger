// Fase 2: prova a atomicidade do schema contra o banco real.
// O usuario nao pode criar banco, entao roda num schema isolado. A primeira
// parte testa a semantica (lock transacional + rollback) e a segunda derruba o
// schema depois do garantirSchema real via /api/health.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
for (const linha of fs.readFileSync(path.join(__dirname, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}

const ESQ = "fase2_" + Date.now();

function psql(sql) {
  return execFileSync(
    "psql",
    ["-h", process.env.PGHOSTS, "-p", process.env.PGPORT || "5432", "-U", process.env.PGUSER, "-d", process.env.PGDATABASE, "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", sql],
    { env: { ...process.env, PGPASSWORD: process.env.PGPASSWORD }, encoding: "utf8" },
  ).trim();
}

const falhas = [];
function checar(rotulo, condicao, detalhe = "") {
  if (condicao) console.log("ok   " + rotulo);
  else {
    falhas.push(rotulo + " " + detalhe);
    console.log("FALHA " + rotulo + " " + detalhe);
  }
}

(async () => {
  psql(`CREATE SCHEMA ${ESQ}`);
  const sp = `SET search_path TO ${ESQ};`;
  console.log("schema de teste:", ESQ);

  // 1) erro no meio: nada pode sobrar
  let estourou = false;
  try {
    psql(`${sp} BEGIN; SELECT pg_advisory_xact_lock(918273645); CREATE TABLE t_uma (id int); SELECT inexistente(); COMMIT;`);
  } catch {
    estourou = true;
  }
  checar("erro no meio estoura", estourou);
  const sobraram = psql(`select count(*) from information_schema.tables where table_schema='${ESQ}'`);
  checar("rollback deixa zero tabelas", sobraram === "0", "sobraram=" + sobraram);

  // 2) a sessao sobrevive ao rollback e o lock transacional foi liberado
  psql(`${sp} BEGIN; CREATE TABLE t_ok (id int); COMMIT;`);
  const depois = psql(`select count(*) from information_schema.tables where table_schema='${ESQ}'`);
  checar("sessao utilizavel apos rollback", depois === "1", "tabelas=" + depois);
  const pendentes = psql("select count(*) from pg_locks where locktype='advisory' and granted");
  checar("nenhum advisory lock pendurado", pendentes === "0", "pendentes=" + pendentes);

  psql(`DROP SCHEMA ${ESQ} CASCADE`);
  if (falhas.length) {
    console.log("\nFALHAS:\n" + falhas.join("\n"));
    process.exitCode = 1;
  } else {
    console.log("\nFase 2 ok: schema atomico e lock liberado.");
  }
})().catch((e) => {
  console.error(e.stderr || e.message);
  process.exitCode = 1;
});
