// Gateway de checkout: os quatro bloqueios e o caminho feliz.
// 403/404/409 nunca podem virar checkout servido calado.
import type { Api } from "./_tipos.ts";

export async function casos({ ok, sql, gateway, pagina, rotas }: Api) {
  await sql(`INSERT INTO funis (id, nome, ativo, idiomas) VALUES ('it-gw', 'IT GW', true, 'en,pt') ON CONFLICT (id) DO NOTHING`);
  await sql(
    `INSERT INTO funil_paginas (funil, caminho, nome, ordem) VALUES ('it-gw', 'index.html', 'Front', 10)
     ON CONFLICT (funil, caminho) DO NOTHING`,
  );
  await sql(
    `INSERT INTO checkout_links (funil, idioma, produto, pagina, link)
     VALUES ('it-gw', 'en', 'front', 'index.html', 'https://go.perfectpay.com.br/PPU38ABC')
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
  ok("409 não entrega URL pagável sem código", !semCodigo.url, String(semCodigo.url || ""));

  // Produtor (sem aff) recebe o link cru.
  r = await rotas.gateway(gateway({ funil: "it-gw", idioma: "en" }));
  const produtor = await r.json();
  ok("produtor recebe o link", r.status === 200 && produtor.ok === true, String(r.status));
  ok("link puro sem codigo aplicado", produtor.aff_aplicado === false, String(produtor.aff_aplicado));

  await sql(
    `INSERT INTO checkout_links (funil, idioma, produto, pagina, link)
     VALUES ('it-gw', 'en', 'completo', 'index.html', 'https://go.perfectpay.com.br/PPU38DEF')
     ON CONFLICT (funil, idioma, produto) DO UPDATE SET pagina = EXCLUDED.pagina, link = EXCLUDED.link`,
  );
  r = await rotas.pagina(pagina({ funil: "it-gw", idioma: "en", pagina: "index.html" }));
  const daPagina = await r.json();
  ok("pagina devolve os dois checkouts", r.status === 200 && Array.isArray(daPagina.checkouts) && daPagina.checkouts.length === 2, String(daPagina.checkouts && daPagina.checkouts.length));

  r = await rotas.pagina(pagina({ funil: "it-gw", idioma: "en", pagina: "/en/index.html" }));
  const comIdioma = await r.json();
  ok("caminho com idioma casa com a pagina cadastrada", r.status === 200 && comIdioma.pagina === "index.html", String(comIdioma.pagina));

  r = await rotas.pagina(pagina({ funil: "it-gw", idioma: "en", pagina: "obrigado.html" }));
  const fora = await r.json();
  ok("pagina nao cadastrada -> 404", r.status === 404 && fora.motivo === "pagina_nao_cadastrada", `${r.status} ${fora.motivo}`);

  await sql(
    `INSERT INTO funil_paginas (funil, caminho, nome, ordem) VALUES ('it-gw', 'upsell/up2', 'Upsell 2', 20)
     ON CONFLICT (funil, caminho) DO NOTHING`,
  );
  await sql(
    `INSERT INTO checkout_links (funil, idioma, produto, pagina, link)
     VALUES ('it-gw', 'en', 'up2', 'upsell/up2', '')
     ON CONFLICT (funil, idioma, produto) DO UPDATE SET pagina = EXCLUDED.pagina, link = EXCLUDED.link`,
  );

  r = await rotas.gateway(gateway({ funil: "it-gw", idioma: "en", slot: "up2", pagina: "upsell/up2" }));
  const vazioGw = await r.json();
  ok("gateway slot vazio -> 409 checkout_vazio", r.status === 409 && vazioGw.motivo === "checkout_vazio", `${r.status} ${vazioGw.motivo}`);
  ok("gateway slot vazio nao entrega URL", !vazioGw.url, String(vazioGw.url || ""));

  r = await rotas.gateway(gateway({ funil: "it-gw", idioma: "en", pagina: "upsell/up2" }));
  const vazioGwPagina = await r.json();
  ok("gateway sem slot em pagina so vazia -> 409", r.status === 409 && vazioGwPagina.motivo === "checkout_vazio", `${r.status} ${vazioGwPagina.motivo}`);

  r = await rotas.pagina(pagina({ funil: "it-gw", idioma: "en", pagina: "upsell/up2" }));
  const vazioPagina = await r.json();
  ok("pagina so com slot vazio -> 409 checkout_vazio", r.status === 409 && vazioPagina.motivo === "checkout_vazio", `${r.status} ${vazioPagina.motivo}`);
  ok("pagina vazia lista o slot sem URL", Array.isArray(vazioPagina.checkouts) && vazioPagina.checkouts.length === 1 && vazioPagina.checkouts[0].motivo === "checkout_vazio" && !vazioPagina.checkouts[0].url, JSON.stringify(vazioPagina.checkouts || []));

  r = await rotas.gateway(gateway({ funil: "it-gw", idioma: "en", slot: "up2", pagina: "upsell/up2", aff: "AFF-QA-GW" }));
  const vazioAff = await r.json();
  ok("afiliado em slot vazio continua checkout_vazio", r.status === 409 && vazioAff.motivo === "checkout_vazio", `${r.status} ${vazioAff.motivo}`);

  await sql(
    `UPDATE checkout_links SET link = '' WHERE funil = 'it-gw' AND idioma = 'en' AND produto = 'completo'`,
  );
  r = await rotas.pagina(pagina({ funil: "it-gw", idioma: "en", pagina: "index.html" }));
  const mista = await r.json();
  const preenchido = (mista.checkouts || []).find((c: { slot?: string }) => c.slot === "front");
  const vazioMisto = (mista.checkouts || []).find((c: { slot?: string }) => c.slot === "completo");
  ok("pagina mista continua 200", r.status === 200 && mista.ok === true, `${r.status} ${mista.ok}`);
  ok("pagina mista entrega o slot preenchido", Boolean(preenchido && preenchido.ok && preenchido.url), JSON.stringify(preenchido || {}));
  ok("pagina mista marca o slot vazio", Boolean(vazioMisto && vazioMisto.ok === false && vazioMisto.motivo === "checkout_vazio" && !vazioMisto.url), JSON.stringify(vazioMisto || {}));

  await sql(
    `INSERT INTO funil_paginas (funil, caminho, nome, ordem) VALUES ('it-gw', 'upsell/up3', 'Upsell 3', 30)
     ON CONFLICT (funil, caminho) DO NOTHING`,
  );
  r = await rotas.pagina(pagina({ funil: "it-gw", idioma: "en", pagina: "upsell/up3" }));
  const semLinha = await r.json();
  ok("pagina cadastrada sem linha -> 404 checkout_nao_encontrado", r.status === 404 && semLinha.motivo === "checkout_nao_encontrado", `${r.status} ${semLinha.motivo}`);

  r = await rotas.gateway(gateway({ funil: "it-gw", idioma: "en", slot: "nao-existe", pagina: "index.html" }));
  const inexistente = await r.json();
  ok("slot inexistente -> 404 checkout_nao_encontrado", r.status === 404 && inexistente.motivo === "checkout_nao_encontrado", `${r.status} ${inexistente.motivo}`);
}
