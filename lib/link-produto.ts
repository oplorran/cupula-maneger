/**
 * Link que o afiliado divulga: a página do produto no site do funil, já com o
 * código daquele slot.
 *
 * Fica em `lib/` (e não no componente) porque servidor e cliente precisam da
 * mesma regra: o painel do afiliado renderiza pelo servidor e a tela de
 * atribuição calcula ao digitar. Regra duplicada divergiria.
 *
 * O caminho muda por tipo: entrada é `/{idioma}/`; upsell é
 * `/{idioma}/upsell/{slot}/`. Plano (`basico`, `iniciante`...) não tem página
 * própria e aponta para a entrada. Checkout Paggins não é página de funil: é o
 * próprio checkout, com `aff`.
 */

const SLOTS_DE_ENTRADA = new Set(["front", "basic", "basico", "completo", "complete"]);

export type ProdutoDoLink = {
  idioma: string;
  slot: string;
  link: string;
  plataforma: string;
};

export function linkDoProduto(baseUrlFunil: string, produto: ProdutoDoLink, codigo: string): string {
  const cod = String(codigo || "").trim();

  if (produto.plataforma === "paggins") {
    try {
      const u = new URL(produto.link);
      if (cod) u.searchParams.set("aff", cod);
      return u.toString();
    } catch {
      return produto.link;
    }
  }

  const raiz = String(baseUrlFunil || "").replace(/\/+$/, "");
  if (!raiz) return "";
  const slot = String(produto.slot || "").toLowerCase();
  const caminho = SLOTS_DE_ENTRADA.has(slot)
    ? `${raiz}/${produto.idioma}/`
    : /^up[1-9]$/.test(slot)
      ? `${raiz}/${produto.idioma}/upsell/${slot}/`
      : /^cu[1-9]$/.test(slot)
        ? `${raiz}/${produto.idioma}/upsell/up${slot.slice(2)}/`
        : `${raiz}/${produto.idioma}/`;
  const parametro = cod ? `?ref=${encodeURIComponent(cod)}&src=${encodeURIComponent(cod)}` : "";
  return `${caminho}${parametro}`;
}
