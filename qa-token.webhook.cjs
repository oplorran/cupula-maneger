// Valida o token que a PerfectPay forneceu, no servidor publicado.
// 200 = aceito; 403 = token recusado (env nao chegou ao processo).
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
for (const linha of fs.readFileSync(path.join(__dirname, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}

const URL_ALVO = process.argv[2] || "https://cupula-manager.cupulaserver.online/api/webhooks/perfectpay";
const TOKEN = process.env.PERFECTPAY_WEBHOOK_TOKEN;
const SEGREDO = process.env.PERFECTPAY_WEBHOOK_SECRET;

async function disparar(rotulo, token, assinar) {
  const corpo = JSON.stringify({
    code: "PP_QA" + Date.now(),
    sale_status_enum: "approved",
    customer: { email: "qa-fase3@teste.local", name: "QA Fase 3", ip: "203.0.113.10" },
    product: { name: "QA", price: 37 },
    timestamp: Math.floor(Date.now() / 1000),
  });
  const headers = { "content-type": "application/json" };
  if (token) headers.authorization = "Bearer " + token;
  if (assinar && SEGREDO) {
    const t = Math.floor(Date.now() / 1000);
    headers["x-perfectpay-signature"] = crypto.createHmac("sha256", SEGREDO).update(corpo).digest("hex");
    headers["x-perfectpay-timestamp"] = String(t);
  }
  const r = await fetch(URL_ALVO, { method: "POST", headers, body: corpo });
  const txt = await r.text();
  const esperado = /token novo|sem assinatura/.test(rotulo) ? 200 : /sem token/.test(rotulo) ? 403 : null;
  const ok = esperado === null || r.status === esperado;
  console.log((ok ? "ok   " : "FALHA ") + rotulo + " -> " + r.status + " " + txt.slice(0, 60));
  return ok;
}

(async () => {
  const a = await disparar("token novo aceito", TOKEN, true);
  const b = await disparar("token errado recusado", "token-que-nao-existe", true);
  const c = await disparar("sem token recusado", null, true);
  const d = await disparar("sem assinatura aceito", TOKEN, false);
  console.log(a && b && c && d ? "\nToken ok; HMAC opcional confirmado" : "\nFALHOU");
  process.exitCode = a && b && c && d ? 0 : 1;
})();
