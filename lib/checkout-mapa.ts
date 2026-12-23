import { sql } from "./db";
import { garantirSchema } from "./schema";
import type { Plataforma } from "./plataforma";
import { caminhoDeCadastro, normalizarPagina, paginaPadraoDoProduto } from "./pagina-funil";
import { paginaCadastrada } from "./pagina-mapa";

/**
 * Mapa de checkouts (CS-005/CS-006): a fonte da verdade é a tabela
 * `checkout_links` (funil, idioma, produto, página, link), editável no painel
 * admin. Cada funil consulta o banco pelo protocolo de integração, nunca por
 * link cravado no código.
 *
 * Uma página pode ter vários checkouts (dois planos no front). A chave do
 * botão é o `produto`; a página diz onde ele entra.
 */

export type LinhaCheckout = {
  funil: string;
  idioma: string;
  produto: string;
  pagina: string;
  link: string;
  product_code: string;
  plataforma: Plataforma | "outro";
  parametro: string;
};

export function linhaCheckout(
  funil: string,
  idioma: string,
  produto: string,
  link: string,
  productCode = "",
  pagina = "",
): LinhaCheckout {
  return {
    funil,
    idioma,
    produto,
    pagina: normalizarPagina(pagina || paginaPadraoDoProduto(funil, produto)),
    link,
    product_code: String(productCode || "").trim().toUpperCase(),
    plataforma: plataformaOuOutro(link),
    parametro: parametroDoLink(link),
  };
}

function plataformaOuOutro(link: string): Plataforma | "outro" {
  const h = (() => {
    try {
      return new URL(link).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  })();
  if (/(^|\.)(paggins\.com|api\.paggins\.com)$/i.test(h)) return "paggins";
  if (/(^|\.)(centerpag\.com|perfectpay\.com\.br)$/i.test(h)) return "perfectpay";
  return "outro";
}

function parametroDoLink(link: string): string {
  const p = plataformaOuOutro(link);
  if (p === "paggins") return "aff";
  if (p === "perfectpay") return "ref+src";
  return "-";
}

type RowCheckout = {
  funil: string;
  idioma: string;
  produto: string;
  pagina: string | null;
  link: string;
  product_code: string | null;
};

function daLinha(r: RowCheckout): LinhaCheckout {
  return linhaCheckout(r.funil, r.idioma, r.produto, r.link || "", r.product_code || "", r.pagina || "");
}

export async function listarCheckoutLinks(funil = ""): Promise<LinhaCheckout[]> {
  await garantirSchema();
  const rows = funil
    ? await sql<RowCheckout>(
        `SELECT funil, idioma, produto, pagina, link, product_code FROM checkout_links WHERE funil = $1 ORDER BY idioma, pagina, produto`,
        [funil],
      )
    : await sql<RowCheckout>(
        `SELECT funil, idioma, produto, pagina, link, product_code FROM checkout_links ORDER BY funil, idioma, pagina, produto`,
      );
  return rows.map(daLinha);
}

export async function listarLinhasDaPagina(funil: string, idioma: string, pagina: string): Promise<LinhaCheckout[]> {
  await garantirSchema();
  const pag = normalizarPagina(pagina);
  const rows = await sql<RowCheckout>(
    `SELECT funil, idioma, produto, pagina, link, product_code FROM checkout_links
      WHERE funil = $1 AND idioma = $2 AND pagina = $3
      ORDER BY produto`,
    [funil, idioma, pag],
  );
  return rows.map(daLinha);
}

export async function listarCheckoutsDaPagina(funil: string, idioma: string, pagina: string): Promise<LinhaCheckout[]> {
  const linhas = await listarLinhasDaPagina(funil, idioma, pagina);
  return linhas.filter((linha) => String(linha.link || "").trim());
}

export async function salvarCheckoutLink(entrada: {
  funil: string;
  idioma: string;
  produto: string;
  link: string;
  product_code?: string;
  pagina?: string;
}) {
  const funil = String(entrada.funil || "").trim().toLowerCase();
  const idioma = String(entrada.idioma || "").trim().toLowerCase() || "en";
  const produto = String(entrada.produto || "").trim().toLowerCase() || "front";
  const link = String(entrada.link || "").trim();
  const productCode = String(entrada.product_code || "").trim().toUpperCase();
  const pagina = caminhoDeCadastro(entrada.pagina || "");
  if (!funil || !pagina) return null;
  await garantirSchema();
  if (!(await paginaCadastrada(funil, pagina))) return null;
  const rows = await sql<RowCheckout>(
    `INSERT INTO checkout_links (funil, idioma, produto, pagina, link, product_code, atualizado_em)
     VALUES ($1,$2,$3,$4,$5,$6,now())
     ON CONFLICT (funil, idioma, produto) DO UPDATE
       SET link = EXCLUDED.link,
           pagina = EXCLUDED.pagina,
           product_code = CASE WHEN EXCLUDED.product_code = '' THEN checkout_links.product_code ELSE EXCLUDED.product_code END,
           atualizado_em = now()
     RETURNING funil, idioma, produto, pagina, link, product_code`,
    [funil, idioma, produto, pagina, link, productCode],
  );
  return rows[0] ? daLinha(rows[0]) : null;
}

export async function apagarCheckoutLink(funil: string, idioma: string, produto: string) {
  await garantirSchema();
  await sql(`DELETE FROM checkout_links WHERE funil = $1 AND idioma = $2 AND produto = $3`, [funil, idioma, produto]);
}

/** Busca o link de um checkout (funil, idioma, produto). */
export async function linkDoCheckout(funil: string, idioma: string, produto: string): Promise<LinhaCheckout | null> {
  await garantirSchema();
  const rows = await sql<RowCheckout>(
    `SELECT funil, idioma, produto, pagina, link, product_code FROM checkout_links
      WHERE funil = $1 AND idioma = $2 AND produto = $3 LIMIT 1`,
    [funil, idioma, produto],
  );
  if (!rows.length) return null;
  return daLinha(rows[0]);
}
