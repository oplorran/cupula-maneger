/**
 * Página do funil onde o checkout entra.
 *
 * O admin indica o caminho (`cta.html`, `upsell/up1`). A visita chega com
 * idioma no caminho (`/en/cta.html`); a busca tira o idioma e compara só a
 * página, para o mesmo cadastro valer em `/en/` e `/pt/`.
 */

const IDIOMA_NO_CAMINHO = /^(en|pt|es|fr|it|de|pt-iso|es-iso)\//;

export function normalizarPagina(bruto: unknown): string {
  let v = String(bruto || "")
    .trim()
    .toLowerCase()
    .replace(/\\/g, "/");
  v = v.replace(/^https?:\/\/[^/]+/i, "");
  v = v.split("?")[0].split("#")[0];
  v = v.replace(/^\/+/, "").replace(/\/+$/, "");
  v = v.replace(IDIOMA_NO_CAMINHO, "");
  v = v.replace(/\/index\.html$/, "");
  if (!v || v === "index.html") return "index.html";
  return v;
}

/**
 * Caminho aceito no cadastro. Vazio não vira `index.html`: isso gravaria a
 * home quando o admin esqueceu o campo.
 */
export function caminhoDeCadastro(bruto: unknown): string | null {
  const cru = String(bruto || "").trim();
  if (!cru) return null;
  if (cru.includes("..")) return null;
  const caminho = normalizarPagina(cru);
  if (!/^[a-z0-9][a-z0-9._/-]*$/.test(caminho)) return null;
  return caminho;
}

/** Rótulo inicial da página, a partir do caminho. */
export function nomePadraoDaPagina(caminho: string): string {
  const c = String(caminho || "").trim();
  if (c === "cta.html") return "Front CTA";
  if (c === "index.html") return "Front";
  const up = c.match(/^upsell\/(up[1-9])$/);
  if (up) return `Upsell ${up[1].slice(2)}`;
  return c;
}

/** Ordem sugerida: front primeiro, depois upsell. */
export function ordemPadraoDaPagina(caminho: string): number {
  const c = String(caminho || "").trim();
  if (c === "index.html" || c === "cta.html") return 10;
  const up = c.match(/^upsell\/up([1-9])$/);
  if (up) return 20 + Number(up[1]);
  return 50;
}

/** Página inicial sugerida pelo nome do produto, para o legado sem página. */
export function paginaPadraoDoProduto(funil: string, produto: string): string {
  const slot = String(produto || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  if (/^up[1-9]$/.test(slot)) return `upsell/${slot}`;
  if (/^cu[1-9]$/.test(slot)) return `upsell/up${slot.slice(2)}`;
  const f = String(funil || "").trim().toLowerCase();
  if (f === "insta" && /^(front|basic|basico|completo|complete)$/.test(slot)) return "cta.html";
  return "index.html";
}
