// Fase 5: enriquecimento do Purchase pelo navegador.
// Cobre o formato do fbc/fbp, o freio por IP, a gravacao e a corrida
// (upsell antes do webhook e depois do webhook). Limpa tudo o que cria.
const fs = require("fs");
const path = require("path");
for (const linha of fs.readFileSync(path.join(__dirname, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}

const BASE = process.argv[2] || "http://127.0.0.1:3005";
const EMAIL = `qa-f5-${Date.now()}@teste.local`;
const PEDIDO = `PP_F5_${Date.now()}`;
const FBC_OK = "fb.1.1700000000000.IwAR1234567890abc";
const FBP_OK = "fb.1.1700000000000.987654321";

let falhas = 0;
function ok(rotulo, cond, extra = "") {
  console.log(`${cond ? "ok  " : "FALHA"} ${rotulo}${extra ? " — " + extra : ""}`);
  if (!cond) falhas++;
}

const post = (caminho, corpo, headers = {}) =>
  fetch(`${BASE}${caminho}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(corpo),
  });

(async () => {
  // Formato: fbclid cru vira fbc completo; lixo e recusado.
  const { normalizarFbc, normalizarFbp } = await import("./lib/enriquecimento.ts");
  const doCru = normalizarFbc("IwAR1234567890abc");
  ok("fbclid cru vira fbc", Boolean(doCru && /^fb\.1\.\d+\.IwAR/.test(doCru)), String(doCru));
  ok("fbc completo e preservado", normalizarFbc(FBC_OK) === FBC_OK);
  ok("fbc invalido recusado", normalizarFbc("fb.1.abc") === null, String(normalizarFbc("fb.1.abc")));
  ok("fbp invalido recusado", normalizarFbp("lixo") === null);
  ok("fbp valido aceito", normalizarFbp(FBP_OK) === FBP_OK);

  // Sem e-mail.
  const semEmail = await post("/api/enrich-purchase", { fbc: FBC_OK });
  ok("exige e-mail", semEmail.status === 400, String(semEmail.status));

  // Sem dado nenhum: 200 sem atualizar (nao e erro).
  const vazio = await post("/api/enrich-purchase", { email: EMAIL });
  const dVazio = await vazio.json();
  ok("sem dados responde ok sem atualizar", vazio.status === 200 && dVazio.atualizadas === 0, JSON.stringify(dVazio));

  // Caminho normal: grava.
  const bom = await post("/api/enrich-purchase", { email: EMAIL, fbc: FBC_OK, fbp: FBP_OK, visitorId: "vid-1" });
  const dBom = await bom.json();
  ok("aceita enriquecimento", bom.status === 200 && dBom.ok === true, JSON.stringify(dBom));

  const { sql } = await import("./lib/db.ts");
  const guardado = await sql(`SELECT fbc, fbp, visitor_id FROM enriquecimentos WHERE email = $1`, [EMAIL]);
  ok("fbc gravado", guardado[0]?.fbc === FBC_OK, String(guardado[0]?.fbc));
  ok("fbp gravado", guardado[0]?.fbp === FBP_OK);
  ok("visitante gravado", guardado[0]?.visitor_id === "vid-1");

  // Nao sobrescreve o que ja existe.
  await post("/api/enrich-purchase", { email: EMAIL, fbc: "fb.1.1800000000000.OUTROabc1234" });
  const depois = await sql(`SELECT fbc FROM enriquecimentos WHERE email = $1`, [EMAIL]);
  ok("nao sobrescreve fbc existente", depois[0]?.fbc === FBC_OK, String(depois[0]?.fbc));

  // Corrida: venda aprovada SEM fbc, enriquecimento chegando depois.
  await sql(
    `INSERT INTO vendas (pedido, email, produto, valor, moeda, status, funil, idioma)
     VALUES ($1,$2,'QA',97,'BRL','approved','insta','en')`,
    [PEDIDO, EMAIL],
  );
  await sql(`UPDATE vendas SET fbc = NULL, fbp = NULL WHERE pedido = $1`, [PEDIDO]);
  const { repassarParaVendas } = await import("./lib/enriquecimento.ts");
  const quantas = await repassarParaVendas(EMAIL);
  const venda = await sql(`SELECT fbc, fbp FROM vendas WHERE pedido = $1`, [PEDIDO]);
  ok("enriquecimento alcanca a venda existente", quantas >= 1 && venda[0]?.fbc === FBC_OK, String(venda[0]?.fbc));

  // E o caminho inverso: o webhook acha o enriquecimento do e-mail.
  const { enriquecimentoDoEmail } = await import("./lib/enriquecimento.ts");
  const achado = await enriquecimentoDoEmail(EMAIL);
  ok("webhook consegue ler o enriquecimento", achado?.fbc === FBC_OK, String(achado?.fbc));

  // Freio por IP (21a chamada do mesmo IP na janela).
  let bloqueou = false;
  for (let i = 0; i < 25; i++) {
    const r = await post("/api/enrich-purchase", { email: `limite-${i}@qa.local`, fbp: FBP_OK }, { "x-forwarded-for": "203.0.113.77" });
    if (r.status === 429) {
      bloqueou = true;
      break;
    }
  }
  ok("freia rajada do mesmo IP", bloqueou);

  // Limpeza.
  await sql(`DELETE FROM vendas WHERE pedido = $1`, [PEDIDO]);
  await sql(`DELETE FROM enriquecimentos WHERE email = $1 OR email LIKE 'limite-%@qa.local'`, [EMAIL]);

  console.log(falhas ? `\n${falhas} falha(s)` : "\nFase 5 ok.");
  process.exit(falhas ? 1 : 0);
})();
