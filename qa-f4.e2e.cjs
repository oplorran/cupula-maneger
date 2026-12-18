// QA ponta a ponta do robo: login, sessao, funil servindo o script, e as
// falhas que o veredito precisa pegar. Roda com o dev server em 3005 e o
// funil em 4321.
const BASE = "http://127.0.0.1:3005";
const FUNIL = "http://127.0.0.1:4321";

let falhas = 0;
function ok(rotulo, cond, extra = "") {
  console.log(`${cond ? "ok  " : "FALHA"} ${rotulo}${extra ? " — " + extra : ""}`);
  if (!cond) falhas++;
}

(async () => {
  const login = await fetch(`${BASE}/api/admin/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "admin@cupula.local", senha: "CupulaManager#2026" }),
  });
  ok("login admin", login.status === 200, String(login.status));
  const cookie = (login.headers.getSetCookie ? login.headers.getSetCookie() : []).map((c) => c.split(";")[0]).join("; ");
  if (!cookie) return fim();

  const abrir = await fetch(`${BASE}/api/robo/sessao`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ funil: "insta", idioma: "en", alvo: "@qa_robo" }),
  });
  const d = await abrir.json();
  ok("abre sessao", abrir.status === 200 && d.ok === true, JSON.stringify(d).slice(0, 200));
  if (!d.sessao) return fim();

  // O funil de teste roda em outra porta, entao a sessao guarda o base_url
  // publicado; aqui reescrevemos a URL para a porta local.
  const alvo = new URL(d.url);
  const local = `${FUNIL}${alvo.pathname}${alvo.search}`;

  const html = await (await fetch(local)).text();
  const temSessao = html.includes(`send({tipo:"pagina"`);
  ok("funil injeta o script do robo", temSessao);
  ok("sessao so aparece com ?robo", html.includes(`"${d.sessao}"`), d.sessao);
  ok("pixel injetado (px)", /__CUPULA_PIXEL__=|,\s*"?\d{6,}/.test(html) && html.includes(String(alvo.searchParams.get("px") || "")));
  ok("nao injeta sem robo", !(await (await fetch(`${FUNIL}/en/`)).text()).includes("cupula-robo"));

  // Nenhum evento ainda: reprova por nao chegar no checkout.
  const vazio = await (await fetch(`${BASE}/api/robo/resultado`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ sessao: d.sessao, checkout: "", pixels: [], capi: [] }),
  })).json();
  ok("reprova sem checkout", vazio.encontrado === true && vazio.ok === false);

  const bom = await (await fetch(`${BASE}/api/robo/resultado`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({
      sessao: d.sessao,
      checkout: "https://go.perfectpay.com.br/PPU38CQAVD7?ref=" + String(alvo.searchParams.get("aff") || ""),
      pixels: [String(alvo.searchParams.get("px") || "")],
      capi: ["Purchase"],
    }),
  })).json();
  ok("aprova protocolo correto", bom.ok === true, JSON.stringify(bom.motivos || []));

  const semCookie = await fetch(`${BASE}/api/robo/resultado`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sessao: d.sessao, checkout: "https://x.com?ref=a", pixels: [], capi: [] }),
  });
  ok("julgar exige sessao", semCookie.status === 401, String(semCookie.status));

  await fetch(`${BASE}/api/robo/sessao?sessao=${encodeURIComponent(d.sessao)}`, { method: "DELETE", headers: { cookie } });
  const depois = await (await fetch(`${BASE}/api/robo/resultado`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ sessao: d.sessao, checkout: "", pixels: [], capi: [] }),
  })).json();
  ok("sessao fechada nao julga", depois.encontrado !== true);

  fim();
})();

function fim() {
  console.log(falhas ? `\n${falhas} falha(s)` : "\ntudo certo");
  process.exit(falhas ? 1 : 0);
}
