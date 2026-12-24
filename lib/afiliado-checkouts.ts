import { linkDoProduto } from "./link-produto";
import { funisDoAfiliado, linkDeEntrada } from "./afiliado-funis";
import { listarCheckoutLinks } from "./checkout-mapa";
import { sql } from "./db";
import { normalizarSlot } from "./afiliado-codigos";
import { plataformaDoLink } from "./plataforma";

/**
 * Checkouts liberados do afiliado, já com o código do produto embutido.
 *
 * O código é do PRODUTO, não da pessoa: cada linha de `checkout_links` recebe o
 * código daquele slot. Por isso o link é montado aqui, uma vez, e não em cada
 * tela — o painel começou a precisar dos mesmos links em mais de uma página e
 * montar de novo é como o front e o upsell acabam trocados.
 */

export type CheckoutDoAfiliado = {
  funil: string;
  funilNome: string;
  idioma: string;
  produto: string;
  plataforma: string;
  parametro: string;
  codigo: string;
  link: string;
  entrada: string;
};

export async function checkoutsDoAfiliado(
  afiliadoId: number,
  codigoDivulgacao: string,
): Promise<{ checkouts: CheckoutDoAfiliado[]; funis: Awaited<ReturnType<typeof funisDoAfiliado>> }> {
  const funis = await funisDoAfiliado(afiliadoId);
  const liberados = new Set(funis.map((f) => f.id));
  if (!liberados.size) return { checkouts: [], funis };

  const codigos = await sql<{ funil: string; idioma: string; slot: string; codigo: string }>(
    `SELECT funil, idioma, slot, codigo FROM afiliado_codigos WHERE afiliado_id = $1 AND slot <> ''`,
    [afiliadoId],
  );
  const mapaCodigo = new Map(codigos.map((c) => [`${c.funil}|${c.idioma}|${normalizarSlot(c.slot)}`, c.codigo]));

  const checkouts = (await listarCheckoutLinks())
    .filter((c) => liberados.has(c.funil) && String(c.link || "").trim())
    .map((c) => {
      const funil = funis.find((f) => f.id === c.funil);
      const codigo = mapaCodigo.get(`${c.funil}|${c.idioma}|${normalizarSlot(c.produto)}`) || "";
      const plataforma = plataformaDoLink(c.link);
      return {
        funil: c.funil,
        funilNome: funil?.nome || c.funil,
        idioma: c.idioma,
        produto: c.produto,
        plataforma,
        parametro: c.parametro,
        codigo,
        link: linkDoProduto(funil?.base_url || "", { idioma: c.idioma, slot: c.produto, plataforma, link: c.link, funil: c.funil }, codigo),
        entrada: funil ? linkDeEntrada(funil.base_url, c.idioma, codigoDivulgacao, funil.id) : "",
      };
    });

  return { checkouts, funis };
}
