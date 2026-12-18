// Gateway de checkout: os quatro bloqueios e o caminho feliz.
// 403/404/409 nunca podem virar checkout servido calado.
import type { Api } from "./_tipos.ts";

export async function casos({ ok, sql, gateway, rotas }: Api) {
  await sql(`INSERT INTO funis (id, nome, ativo, idiomas) VALUES ('it-gw', 'IT GW', true, 'en,pt') ON CONFLICT (id) DO NOTHING`);
  await sql(
    `INSERT INTO checkout_links (funil, idioma, produto, link)
     VALUES ('it-gw', 'en', 'front', 'https://go.perfectpay.com.br/PPU38ABC')
     ON CONFLICT (funil, idioma, produto) DO NOTHING`,
  );
  let r = await rotas.gateway(gateway({}));
  ok("sem funil -> 400", r.status === 400, `veio ${r.status}`);

  r = await rotas.gateway(gateway({ funil: "nao-existe" }));
  ok("funil inexistente -> 404", r.status === 404, `veio ${r.status}`);

  await sql(`INSERT INTO funis (id, nome, ativo, idiomas) VALUES ('it-gw-off', 'IT Off', false, 'en') ON CONFLICT (id) DO UPDATE SET ativo = false`);
  r = await rotas.gateway(gateway({ funil: "it-gw-off" }));
  ok("funil desligado -> 404", r.status === 404, `veio ${r.status}`);

  r = await rotas.gateway(gateway({ funil: "it-gw", idioma: "de" }));
  ok("idioma nao publicado -> 404", r.status === 404, `veio ${r.status}`);

  r = await rotas.gateway(gateway({ funil: "it-gw", idioma: "en", aff: "AFF-QA-NAO-EXISTE" }));
  ok("afiliado desconhecido -> 404", r.status === 404, `veio ${r.status}`);

  await sql(`INSERT INTO afiliados (nome, email) VALUES ('QA GW', 'it-gw@teste.local') ON CONFLICT DO NOTHING`);
  const af = await sql(`SELECT id FROM afiliados WHERE email = 'it-gw@teste.local' LIMIT 1`);
  const id = af[0].id;
  await sql(`INSERT INTO afiliado_codigos (afiliado_id, funil, plataforma, codigo) VALUES ($1, 'it-gw', 'perfectpay', 'AFF-QA-GW') ON CONFLICT DO NOTHING`, [id]);

  r = await rotas.gateway(gateway({ funil: "it-gw", idioma: "en", aff: "AFF-QA-GW" }));
  ok("afiliado sem liberacao -> 403", r.status === 403, `veio ${r.status}`);

  await sql(`INSERT INTO afiliado_funis (afiliado_id, funil, liberado) VALUES ($1, 'it-gw', true) ON CONFLICT DO NOTHING`, [id]);
  r = await rotas.gateway(gateway({ funil: "it-gw", idioma: "en", aff: "AFF-QA-GW" }));
  const semCodigo = await r.json();
  ok("liberado mas sem codigo do slot -> 409", r.status === 409, `veio ${r.status}`);
  ok("409 traz o link puro como rede", typeof semCodigo.url === "string" && semCodigo.url.includes("perfectpay"), String(semCodigo.url));

  // Produtor (sem aff) recebe o link cru.
  r = await rotas.gateway(gateway({ funil: "it-gw", idioma: "en" }));
  const produtor = await r.json();
  ok("produtor recebe o link", r.status === 200 && produtor.ok === true, String(r.status));
  ok("link puro sem codigo aplicado", produtor.aff_aplicado === false, String(produtor.aff_aplicado));
}
