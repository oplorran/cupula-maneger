// Suite de integracao: roda os cenarios contra um schema isolado.
//
// Cada cenario e um arquivo `tests/integracao/*.mts` exportando `casos(api)`.
// `api` da as ferramentas (sql no schema de teste, POST de webhook assinado,
// facas de dados). O schema tem o nome sorteado e cai no fim, entao a suite
// pode rodar com o dev server ligado sem sujar o banco real.
//
// Uso:  node --experimental-strip-types tests\/integracao\/_rodar.mts
//   (o `npm run test:integra` ja chama assim)
//
// Sai 1 em qualquer falha e 2 quando o ambiente nao esta pronto.
import { spawnSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { pathToFileURL } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, "..", "..");
const ESQ = `integra_${Date.now()}`;

/** `import()` no Windows exige URL `file://`; caminho cru vira protocolo "c:". */
const carregar = (caminho: string) => import(pathToFileURL(caminho).href);

// Env do .env.local (o arquivo do projeto, nao segredo de producao).
const env = { ...process.env };
for (const linha of (await import("node:fs")).readFileSync(join(RAIZ, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
// Os módulos de rota leem process.env: o .env.local precisa chegar neles, não
// só ao objeto local usado para psql/pg.
for (const [chave, valor] of Object.entries(env)) {
  if (process.env[chave] === undefined) process.env[chave] = valor;
}
env.PGOPTIONS = `-c search_path=${ESQ}`;
// O `pg` conhece PGHOST, não PGHOSTS (lista com vírgula é do projeto). Usa o
// primeiro host da lista e mantém o resto das variáveis como estão.
env.PGHOST = String(env.PGHOSTS || env.PGHOST || "127.0.0.1").split(",")[0].trim();
for (const chave of ["PGHOST", "PGUSER", "PGPASSWORD", "PGDATABASE", "PGPORT"]) {
  if (env[chave]) process.env[chave] = env[chave];
}
process.env.PGOPTIONS = env.PGOPTIONS;

function psql(sql: string) {
  const r = spawnSync(
    "psql",
    ["-h", env.PGHOSTS || "127.0.0.1", "-p", env.PGPORT || "5432", "-U", env.PGUSER || "postgres", "-d", env.PGDATABASE || "postgres", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", sql],
    { env: { ...env, PGPASSWORD: env.PGPASSWORD }, encoding: "utf8" },
  );
  if (r.status !== 0) throw new Error(r.stderr || "psql falhou");
  return r.stdout.trim();
}

const falhas: string[] = [];
function ok(rotulo: string, condicao: boolean, detalhe = "") {
  if (condicao) console.log(`ok    ${rotulo}`);
  else {
    falhas.push(`${rotulo} ${detalhe}`);
    console.log(`FALHA ${rotulo} ${detalhe}`);
  }
}

psql(`CREATE SCHEMA ${ESQ}`);
const sql = async (texto: string, params: unknown[] = []) => {
  // Query com bind: passa por um wrapper temporario, sem interpolar valor.
  const { Client } = await import("pg");
  const c = new Client({ host: env.PGHOSTS, port: Number(env.PGPORT || 5432), user: env.PGUSER, password: env.PGPASSWORD, database: env.PGDATABASE });
  await c.connect();
  try {
    await c.query(`SET search_path TO ${ESQ}`);
    const r = await c.query(texto, params);
    return r.rows;
  } finally {
    await c.end();
  }
};

/** Assina o corpo como a origem assinaria, para exercitar o HMAC de verdade. */
function assinar(raw: string, segredo = env.PERFECTPAY_WEBHOOK_SECRET || "segredo-qa") {
  const ts = String(Math.round(Date.now() / 1000));
  return { "x-perfectpay-signature": createHmac("sha256", segredo).update(raw).digest("hex"), "x-perfectpay-timestamp": ts };
}

const { POST: postWebhook } = await carregar(join(RAIZ, "app", "api", "webhooks", "perfectpay", "route.ts"));
const { GET: getPixel } = await carregar(join(RAIZ, "app", "api", "pixel", "route.ts"));
const { GET: getGateway } = await carregar(join(RAIZ, "app", "api", "checkout", "gateway", "route.ts"));
const { GET: getPagina } = await carregar(join(RAIZ, "app", "api", "checkout", "pagina", "route.ts"));
const { POST: postEnrich } = await carregar(join(RAIZ, "app", "api", "enrich-purchase", "route.ts"));

const api = {
  ok,
  sql,
  assinar,
  // Requisicoes: monta o Request como o Next faria, sem servidor.
  webhook(corpo: unknown, { token = env.PERFECTPAY_WEBHOOK_TOKEN || "token-qa", headers = {}, assinado = true }: { token?: string; headers?: Record<string, string>; assinado?: boolean } = {}) {
    const raw = typeof corpo === "string" ? corpo : JSON.stringify(corpo);
    return new Request("http://local/api/webhooks/perfectpay", {
      method: "POST",
      headers: { "content-type": "application/json", "x-webhook-token": token, ...(assinado ? assinar(raw) : {}), ...headers },
      body: raw,
    });
  },
  pixel(host: string) {
    return new Request(`http://local/api/pixel?host=${encodeURIComponent(host)}`);
  },
  gateway(q: Record<string, string>) {
    return new Request(`http://local/api/checkout/gateway?${new URLSearchParams(q)}`);
  },
  pagina(q: Record<string, string>) {
    return new Request(`http://local/api/checkout/pagina?${new URLSearchParams(q)}`);
  },
  enrich(corpo: Record<string, unknown>, ip = "203.0.113.10") {
    return new Request("http://local/api/enrich-purchase", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify(corpo),
    });
  },
};

const rotas = { webhook: postWebhook, pixel: getPixel, gateway: getGateway, pagina: getPagina, enrich: postEnrich };

let modulos = [];
try {
  modulos = readdirSync(AQUI).filter((f) => f.endsWith(".mts") && !f.startsWith("_"));
} catch (erro) {
  console.error("sem casos:", erro instanceof Error ? erro.message : erro);
  process.exit(2);
}
if (!modulos.length) {
  console.error("nenhum cenario em tests/integracao");
  process.exit(2);
}

try {
  // O schema precisa existir antes de qualquer caso chamar garantirSchema.
  const { garantirSchema } = await carregar(join(RAIZ, "lib", "schema.ts"));
  await garantirSchema();

  for (const arquivo of modulos.sort()) {
    console.log(`\n# ${arquivo.replace(/\.mts$/, "")}`);
    const mod = await carregar(join(AQUI, arquivo));
    const antes = falhas.length;
    try {
      await mod.casos({ ...api, rotas });
    } catch (erro) {
      const msg = erro instanceof Error ? erro.message : String(erro);
      falhas.push(`${arquivo}: ${msg}`);
      console.log(`FALHA ${arquivo} estourou: ${msg}`);
    }
    if (falhas.length > antes) console.log(`(${falhas.length - antes} falha[s] em ${arquivo})`);
  }
} finally {
  psql(`DROP SCHEMA ${ESQ} CASCADE`);
}

console.log(falhas.length ? `\n${falhas.length} falha(s)\n` + falhas.join("\n") : "\nIntegracao ok.");
process.exit(falhas.length ? 1 : 0);
