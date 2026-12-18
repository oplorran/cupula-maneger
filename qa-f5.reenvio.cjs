// Reenvio do Purchase pelo enriquecimento: o caso de duplicar no Gerenciador.
// A Meta deduplica por (event_name, event_id), entao o reenvio precisa sair com
// o PEDIDO como event_id, nunca com um id novo.
const fs = require("fs");
const path = require("path");
for (const linha of fs.readFileSync(path.join(__dirname, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}

const EMAIL = `qa-f5r-${Date.now()}@teste.local`;
const PEDIDO = `PP_F5R_${Date.now()}`;
const FBC = "fb.1.1700000000000.ReenvioABC123";

let falhas = 0;
function ok(rotulo, cond, extra = "") {
  console.log(`${cond ? "ok  " : "FALHA"} ${rotulo}${extra ? " — " + extra : ""}`);
  if (!cond) falhas++;
}

(async () => {
  const { sql } = await import("./lib/db.ts");
  const { POST } = await import("./app/api/enrich-purchase/route.ts");

  // Venda aprovada, Purchase JA enviado com sucesso e SEM fbc.
  await sql(
    `INSERT INTO vendas (pedido, email, produto, valor, moeda, status, funil, idioma)
     VALUES ($1,$2,'QA',97,'BRL','approved','insta','en')`,
    [PEDIDO, EMAIL],
  );
  await sql(
    `INSERT INTO capi_event_logs (event_name, event_id, pedido, fb_success, email, erro)
     VALUES ('Purchase',$1,$1,false,$2,'sem pixel')`,
    [PEDIDO, EMAIL],
  );

  const req = () =>
    new Request("http://local/api/enrich-purchase", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: EMAIL, fbc: FBC }),
    });

  const r = await POST(req());
  const d = await r.json();
  ok("rota responde", r.status === 200, JSON.stringify(d));

  // O Purchase sem fbc estava na trilha: deve ser reenviado, com o pedido como
  // event_id (sem isso a Meta contaria duas compras).
  const logs = await sql(
    `SELECT event_id FROM capi_event_logs WHERE pedido = $1 AND event_name = 'Purchase' ORDER BY id DESC`,
    [PEDIDO],
  );
  ok("reenviou somente com o mesmo event_id", logs.length === 2 && logs[0].event_id === PEDIDO, JSON.stringify(logs));

  // Segunda chamada: agora ja existe Purchase com fb_success apontando o
  // pedido, entao nao deve sair um terceiro envio.
  const r2 = await POST(req());
  const d2 = await r2.json();
  ok("nao reenvia duas vezes", d2.reenviadas === 0, JSON.stringify(d2));

  await sql(`DELETE FROM capi_event_logs WHERE pedido = $1`, [PEDIDO]);
  await sql(`DELETE FROM vendas WHERE pedido = $1`, [PEDIDO]);
  await sql(`DELETE FROM enriquecimentos WHERE email = $1`, [EMAIL]);

  console.log(falhas ? `\n${falhas} falha(s)` : "\nReenvio ok.");
  process.exit(falhas ? 1 : 0);
})();
