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
}
