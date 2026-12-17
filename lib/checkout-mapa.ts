import { sql } from "./db";
import { garantirSchema } from "./schema";
import type { Plataforma } from "./plataforma";

/**
 * Mapa de checkouts (CS-005/CS-006): a fonte da verdade é a tabela
 * `checkout_links` (funil, idioma, produto, link), editável no painel admin.
 * Cada funil consulta o banco pelo protocolo de integração (GET
 * /api/checkout/gateway), nunca por link cravado no código.
 */

export type LinhaCheckout = {
  funil: string;
  idioma: string;
  produto: string;
  link: string;
  plataforma: Plataforma | "outro";
  parametro: string;
};

export function linhaCheckout(funil: string, idioma: string, produto: string, link: string): LinhaCheckout {
  return {
    funil,
    idioma,
    produto,
    link,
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

export async function listarCheckoutLinks(funil = ""): Promise<LinhaCheckout[]> {
  await garantirSchema();
  const rows = funil
    ? await sql<{ funil: string; idioma: string; produto: string; link: string }>(
        `SELECT funil, idioma, produto, link FROM checkout_links WHERE funil = $1 ORDER BY idioma, produto`,
        [funil],
      )
    : await sql<{ funil: string; idioma: string; produto: string; link: string }>(
        `SELECT funil, idioma, produto, link FROM checkout_links ORDER BY funil, idioma, produto`,
      );
  return rows.map((r) => linhaCheckout(r.funil, r.idioma, r.produto, r.link || ""));
}

export async function salvarCheckoutLink(entrada: {
  funil: string;
  idioma: string;
  produto: string;
  link: string;
}) {
  const funil = String(entrada.funil || "").trim().toLowerCase();
  const idioma = String(entrada.idioma || "").trim().toLowerCase() || "en";
  const produto = String(entrada.produto || "").trim().toLowerCase() || "front";
  const link = String(entrada.link || "").trim();
  if (!funil) return null;
  await garantirSchema();
  const rows = await sql<{ funil: string; idioma: string; produto: string; link: string }>(
    `INSERT INTO checkout_links (funil, idioma, produto, link, atualizado_em)
     VALUES ($1,$2,$3,$4,now())
     ON CONFLICT (funil, idioma, produto) DO UPDATE
       SET link = EXCLUDED.link, atualizado_em = now()
     RETURNING funil, idioma, produto, link`,
    [funil, idioma, produto, link],
  );
  return rows[0] ? linhaCheckout(rows[0].funil, rows[0].idioma, rows[0].produto, rows[0].link || "") : null;
}

export async function apagarCheckoutLink(funil: string, idioma: string, produto: string) {
  await garantirSchema();
  await sql(`DELETE FROM checkout_links WHERE funil = $1 AND idioma = $2 AND produto = $3`, [funil, idioma, produto]);
}

/** Busca o link de um checkout (funil, idioma, produto). */
export async function linkDoCheckout(funil: string, idioma: string, produto: string): Promise<LinhaCheckout | null> {
  await garantirSchema();
  const rows = await sql<{ funil: string; idioma: string; produto: string; link: string }>(
    `SELECT funil, idioma, produto, link FROM checkout_links
      WHERE funil = $1 AND idioma = $2 AND produto = $3 LIMIT 1`,
    [funil, idioma, produto],
  );
  if (!rows.length) return null;
  return linhaCheckout(rows[0].funil, rows[0].idioma, rows[0].produto, rows[0].link || "");
}
