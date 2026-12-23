// Pixel por dominio: so dominio ATIVO com token resolve. Pendente e bloqueado nao.
import { cifrar } from "../../lib/cripto.ts";

import type { Api } from "./_tipos.ts";

export async function casos({ ok, sql, pixel, rotas }: Api) {
  await sql(`INSERT INTO funis (id, nome, ativo, idiomas) VALUES ('it-px', 'IT PX', true, 'en') ON CONFLICT (id) DO NOTHING`);

  const caso = async (host: string, status: string, rotulo: string, esperado: boolean) => {
    await sql(`DELETE FROM afiliado_dominios WHERE host = $1`, [host]);
    await sql(`DELETE FROM dominios_sistema WHERE host = $1`, [host]);
    await sql(
      `INSERT INTO dominios_sistema (host, funil, status, pixel_id, pixel_token) VALUES ($1, 'it-px', $2, '999888777666555', $3)
       ON CONFLICT (host) DO UPDATE SET status = EXCLUDED.status, pixel_id = EXCLUDED.pixel_id, pixel_token = EXCLUDED.pixel_token`,
      [host, status, cifrar("tok-it")],
    );
    const r = await rotas.pixel(pixel(host));
    const j = await r.json();
    ok(rotulo, esperado ? j.pixel_id === "999888777666555" : j.pixel_id === null, `pixel_id=${j.pixel_id}`);
  };

  await caso("it-px-ativo.test", "ativo", "dominio ativo resolve o pixel dele", true);
  await caso("it-px-pendente.test", "pendente", "dominio pendente NAO resolve", false);
  await caso("it-px-bloq.test", "bloqueado", "dominio bloqueado NAO resolve", false);

  // Reativar volta a resolver: o status e o que manda, nao o historico.
  await sql(`UPDATE dominios_sistema SET status = 'ativo' WHERE host = 'it-px-pendente.test'`);
  const r = await rotas.pixel(pixel("it-px-pendente.test"));
  const j = await r.json();
  ok("reativado volta a resolver", j.pixel_id === "999888777666555", `pixel_id=${j.pixel_id}`);

  // Ativo mas sem token cifrado nao serve: sem token o CAPI nao dispara.
  await sql(`UPDATE dominios_sistema SET pixel_token = NULL WHERE host = 'it-px-ativo.test'`);
  const r2 = await rotas.pixel(pixel("it-px-ativo.test"));
  const j2 = await r2.json();
  ok("ativo sem token NAO resolve", j2.pixel_id === null, `pixel_id=${j2.pixel_id}`);

  await sql(`INSERT INTO afiliados (nome, email, codigo, ativo) VALUES ('IT PX AF', 'it-px-af@teste.local', 'AFF-ITPX', true) ON CONFLICT (email) DO NOTHING`);
  const af = await sql(`SELECT id FROM afiliados WHERE email = 'it-px-af@teste.local' LIMIT 1`);
  const afiliadoId = Number(af[0]?.id || 0);
  if (afiliadoId) {
    await sql(
      `INSERT INTO funil_paginas (funil, caminho, nome, ordem) VALUES ('it-px', 'index.html', 'Front', 10)
       ON CONFLICT (funil, caminho) DO NOTHING`,
    );
    await sql(
      `INSERT INTO checkout_links (funil, idioma, produto, pagina, link, product_code)
       VALUES ('it-px', 'en', 'full', 'index.html', 'https://go.centerpag.com/PPUTEST', 'PPPBTEST1')
       ON CONFLICT (funil, idioma, produto) DO UPDATE SET product_code = EXCLUDED.product_code, pagina = EXCLUDED.pagina`,
    );
    await sql(
      `INSERT INTO pixel_produto (afiliado_id, product_code, pixel_id, pixel_token)
       VALUES ($1, 'PPPBTEST1', '111222333444555', $2)
       ON CONFLICT (afiliado_id, product_code) DO UPDATE SET pixel_id = EXCLUDED.pixel_id, pixel_token = EXCLUDED.pixel_token`,
      [afiliadoId, cifrar("token-produto-teste-123456")],
    );
    const rp = await rotas.pixel(
      new Request("http://local/api/pixel?host=produtor.test&funil=it-px&idioma=en&slot=front&aff=AFF-ITPX"),
    );
    const jp = await rp.json();
    ok("pixel do produto vence na URL padrao", jp.pixel_id === "111222333444555" && jp.fonte === "produto", `pixel_id=${jp.pixel_id} fonte=${jp.fonte}`);
    ok("api de pixel nao devolve token", jp.pixel_token == null && jp.token == null, JSON.stringify(jp));
  }
}
