// QA da fase 4: schema do robo e contrato da avaliacao.
// Roda com `npx tsx qa-f4.robo.mts`. Limpa tudo o que cria.
import fs from "node:fs";
import path from "node:path";

const env = path.join(process.cwd(), ".env.local");
if (fs.existsSync(env)) {
  for (const linha of fs.readFileSync(env, "utf8").split(/\r?\n/)) {
    const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const { sql } = await import("./lib/db");
const { garantirSchema } = await import("./lib/schema");
const { abrirSessaoRobo, sessaoValida, fecharSessaoRobo, avaliar } = await import("./lib/robo");

let falhas = 0;
function ok(rotulo: string, cond: boolean, extra = "") {
  console.log(`${cond ? "ok  " : "FALHA"} ${rotulo}${extra ? " — " + extra : ""}`);
  if (!cond) falhas++;
}

async function principal() {
  await garantirSchema();

  const f = await sql<{ id: string; base_url: string }>(
    `SELECT id, base_url FROM funis WHERE ativo = true AND base_url <> '' ORDER BY id LIMIT 1`,
  );
  if (!f[0]) {
    console.log("sem funil ativo com base_url: nao da para testar");
    return;
  }

  const s = await abrirSessaoRobo({
    afiliadoId: null,
    funil: f[0].id,
    idioma: "en",
    pixelId: "1234567890",
    baseUrl: f[0].base_url,
    alvo: "@teste",
    ref: "ABC123",
  });

  // A URL vai para o iframe: precisa ser o dominio do funil, com o idioma, o
  // pixel e o codigo. Se o painel apontasse para outro host o teste mentiria.
  const u = new URL(s.url);
  ok("url no dominio do funil", u.origin === new URL(f[0].base_url).origin, u.origin);
  ok("url no idioma", u.pathname.endsWith("/en/"), u.pathname);
  ok("pixel na url", u.searchParams.get("px") === "1234567890");
  ok("codigo do afiliado na url", u.searchParams.get("aff") === "ABC123");
  ok("sessao na url", Boolean(u.searchParams.get("robo")));

  ok("sessao reconhecida", (await sessaoValida(s.sessao, null)) !== null);

  // Veredito bom.
  const bom = await avaliar(
    { ...(await sessaoValida(s.sessao, null))! },
    { checkout: "https://go.perfectpay.com.br/PPU38CQAVD7?ref=ABC123", pixels: ["1234567890"], capi: ["Purchase"] },
  );
  ok("aprova protocolo correto", bom.ok, bom.motivos.join(" | "));

  // Sem codigo no checkout: a venda nao credita o afiliado.
  const semCodigo = await avaliar(
    { ...(await sessaoValida(s.sessao, null))! },
    { checkout: "https://go.perfectpay.com.br/PPU38CQAVD7", pixels: ["1234567890"], capi: ["Purchase"] },
  );
  ok("reprova checkout sem codigo", !semCodigo.ok, semCodigo.motivos.join(" | "));

  // Pixel de outro dominio (o caso que a fase 3 blindou).
  const pixelErrado = await avaliar(
    { ...(await sessaoValida(s.sessao, null))! },
    { checkout: "https://go.perfectpay.com.br/PPU38CQAVD7?ref=ABC123", pixels: ["999999"], capi: ["Purchase"] },
  );
  ok("reprova pixel de outro dominio", !pixelErrado.ok, pixelErrado.motivos.join(" | "));

  // Sessao de outro afiliado nao vale.
  ok("sessao alheia recusada", (await sessaoValida(s.sessao, 999999)) === null);

  // Expirada.
  await sql(`UPDATE robo_sessoes SET expira_em = now() - interval '1 minute' WHERE sessao = $1`, [s.sessao]);
  ok("sessao expirada recusada", (await sessaoValida(s.sessao, null)) === null);

  await fecharSessaoRobo(s.sessao);
  const resta = await sql(`SELECT 1 FROM robo_sessoes WHERE sessao = $1`, [s.sessao]);
  ok("fechar remove a sessao", resta.length === 0);
}

try {
  await principal();
} catch (e) {
  console.log("ERRO", e instanceof Error ? e.message : e);
  falhas++;
}
console.log(falhas ? `\n${falhas} falha(s)` : "\ntudo certo");
process.exit(falhas ? 1 : 0);
