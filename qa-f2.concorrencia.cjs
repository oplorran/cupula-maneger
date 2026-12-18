// Fase 2: concorrencia. Varios processos chamam garantirSchema juntos no MESMO
// schema vazio. Sem lock eficaz eles colidem em CREATE/ALTER; com o lock
// transacional na mesma conexao, um espera o outro e o schema nasce integro.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
for (const linha of fs.readFileSync(path.join(__dirname, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
// Schema único por execução: o teste começa com DROP SCHEMA, então duas
// execuções simultâneas derrubavam o schema uma da outra no meio do voo.
const ESQ = "fase2conc_" + Date.now();

function psql(sql) {
  return execFileSync(
    "psql",
    ["-h", process.env.PGHOSTS, "-p", process.env.PGPORT || "5432", "-U", process.env.PGUSER, "-d", process.env.PGDATABASE, "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", sql],
    { env: { ...process.env, PGPASSWORD: process.env.PGPASSWORD }, encoding: "utf8" },
  ).trim();
}

// Um worker: importa o schema real e chama garantirSchema uma vez.
const WORKER = `
const { garantirSchema } = await import("./lib/schema.ts");
await garantirSchema();
console.log("ok");
`;
(async () => {
  // Restos de execuções antigas (o nome muda a cada vez, então nada é
  // reutilizado): sem isso o banco acumula schema de teste para sempre. O
  // corte por idade evita derrubar um schema que uma execução paralela ainda
  // está usando agora.
  const velhos = psql(
    "select nspname from pg_namespace where nspname like 'fase2conc\\_%' and (select count(*) from pg_stat_activity a where a.state <> 'idle' and a.query like '%' || nspname || '%') = 0",
  ).split(/\r?\n/).filter((s) => s && s !== ESQ);
  for (const velho of velhos) psql(`DROP SCHEMA IF EXISTS ${velho} CASCADE`);

  psql(`CREATE SCHEMA ${ESQ};`);
  fs.writeFileSync(path.join(__dirname, ".qa-worker.mjs"), WORKER);

  const env = { ...process.env, PGOPTIONS: `-c search_path=${ESQ}`, PGPASSWORD: process.env.PGPASSWORD };
  const rodar = () =>
    new Promise((resolve) => {
      const p = require("child_process").spawn(
        "npx",
        ["--yes", "tsx", ".qa-worker.mjs"],
        { env, cwd: __dirname, shell: true },
      );
      let saida = "";
      p.stdout.on("data", (d) => (saida += d));
      p.stderr.on("data", (d) => (saida += d));
      p.on("close", (code) => resolve({ code, saida }));
    });

  const resultados = await Promise.all([rodar(), rodar(), rodar(), rodar()]);
  const falhou = resultados.filter((r) => r.code !== 0);
  falhou.forEach((r) => console.log("--- worker falhou ---\n" + r.saida.slice(0, 400)));
  console.log(`workers ok: ${resultados.length - falhou.length}/${resultados.length}`);

  const tabelas = Number(psql(`select count(*) from information_schema.tables where table_schema='${ESQ}'`));
  console.log("tabelas criadas:", tabelas);

  // Só as travas ADVISORY de sessão do schema (id fixo), e só as concedidas:
  // contar todos os advisory do banco misturava lock de outra suíte rodando.
  const locks = Number(psql(
    "select count(*) from pg_locks where locktype='advisory' and granted and objid = 918273645 and database = (select oid from pg_database where datname = current_database())",
  ));
  console.log("locks pendurados:", locks);

  const ok = falhou.length === 0 && tabelas >= 15 && locks === 0;
  console.log(ok ? "\nFase 2 concorrencia ok." : "\nFALHOU");
  process.exitCode = ok ? 0 : 1;

  fs.unlinkSync(path.join(__dirname, ".qa-worker.mjs"));
  try {
    psql(`DROP SCHEMA IF EXISTS ${ESQ} CASCADE`);
  } catch (e) {
    // Não engolir: se o schema ficar para trás, a próxima execução não é
    // afetada (o nome é único), mas o banco acumula lixo em silêncio.
    console.log("FALHOU ao remover o schema " + ESQ + ": " + e.message);
    process.exitCode = 1;
  }
})();
