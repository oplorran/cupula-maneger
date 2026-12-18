"use strict";

/**
 * server.js — runner Next.js para o site da Cupula.
 *
 * O painel da Cupula sobe um processo Node (`node server.js`) na pasta do site.
 * Este runner garante dependencias, rebuild quando o marcador DEPLOY muda e
 * sobe o Next em modo producao. Nao ha logica de negocio aqui.
 */

const { spawnSync } = require("child_process");
const { createHash } = require("crypto");
const { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } = require("fs");
const http = require("http");
const { join } = require("path");

const PORT = Number(process.env.PORT || 3000);
const HOST = "127.0.0.1";
const ROOT = __dirname;

function stampDeploy() {
  const arquivo = join(ROOT, "DEPLOY");
  if (!existsSync(arquivo)) return "";
  return readFileSync(arquivo, "utf8").trim();
}

function buildValido() {
  return existsSync(join(ROOT, ".next", "BUILD_ID"));
}

/** Hash do arquivo de lock: identifica a árvore de dependências pedida. */
function hashArquivo(caminho) {
  if (!existsSync(caminho)) return "";
  return createHash("sha256").update(readFileSync(caminho)).digest("hex").slice(0, 16);
}

function carimboDeps(caminho) {
  return existsSync(caminho) ? readFileSync(caminho, "utf8").trim() : "";
}

function precisaRebuild(stamp) {
  if (!buildValido()) return true;
  if (!stamp) return false;
  const gravado = join(ROOT, ".next", "CUPULA_DEPLOY");
  if (!existsSync(gravado)) return true;
  return readFileSync(gravado, "utf8").trim() !== stamp;
}

function liberarPorta() {
  if (process.platform !== "win32") return;
  try {
    const out = spawnSync("netstat", ["-ano"], { encoding: "utf8", shell: true });
    const pids = new Set();
    for (const linha of String(out.stdout || "").split(/\r?\n/)) {
      if (!linha.includes(":" + PORT) || !/LISTENING/i.test(linha)) continue;
      const pid = linha.trim().split(/\s+/).pop();
      if (pid && /^\d+$/.test(pid) && pid !== String(process.pid)) pids.add(pid);
    }
    for (const pid of pids) {
      spawnSync("taskkill", ["/F", "/PID", pid, "/T"], { stdio: "ignore", shell: true });
    }
  } catch {
    /* ignora */
  }
}

async function subirNext() {
  // Instala quando falta `next` OU quando a árvore de dependências mudou.
  // A checagem era só `!existsSync(node_modules/next)`: a partir do primeiro
  // start ninguém instalava mais nada, então dependência nova no package.json
  // (next-themes, lucide-react...) nunca chegava ao servidor e o build quebrava
  // com "Module not found" em loop — 20 falhas seguidas, webhook em 502.
  const marcadorDeps = join(ROOT, ".next", "CUPULA_DEPS");
  const hashDeps = hashArquivo(join(ROOT, "package-lock.json"));
  const depsMudaram = !existsSync(join(ROOT, "node_modules", "next")) || carimboDeps(marcadorDeps) !== hashDeps;
  if (depsMudaram) {
    console.log("[cupula-manager] npm install");
    const inst = spawnSync("npm", ["install", "--include=dev"], { cwd: ROOT, stdio: "inherit", shell: true });
    if (inst.status !== 0) throw new Error("npm install falhou");
    try {
      mkdirSync(join(ROOT, ".next"), { recursive: true });
      writeFileSync(marcadorDeps, hashDeps);
    } catch {
      /* ignore */
    }
  }
  const stamp = stampDeploy();
  if (precisaRebuild(stamp)) {
    if (existsSync(join(ROOT, ".next"))) {
      rmSync(join(ROOT, ".next"), { recursive: true, force: true });
    }
    console.log("[cupula-manager] next build");
    const build = spawnSync("npx", ["next", "build"], { cwd: ROOT, stdio: "inherit", shell: true });
    if (build.status !== 0) throw new Error("next build falhou");
    if (stamp) {
      try {
        mkdirSync(join(ROOT, ".next"), { recursive: true });
        writeFileSync(join(ROOT, ".next", "CUPULA_DEPLOY"), stamp);
      } catch {
        /* ignore */
      }
    }
  }
  liberarPorta();
  const next = require("next");
  const app = next({ dev: false, hostname: HOST, port: PORT, dir: ROOT });
  await app.prepare();
  const handle = app.getRequestHandler();
  http.createServer((req, res) => handle(req, res)).listen(PORT, HOST, () => {
    console.log(`[cupula-manager] next em http://${HOST}:${PORT}`);
  });
}

subirNext().catch((e) => {
  console.error("[cupula-manager]", e instanceof Error ? e.message : e);
  process.exit(1);
});
