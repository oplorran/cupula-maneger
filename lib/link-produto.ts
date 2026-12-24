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
  funil?: string;
};

/** Entrada divulgável: raiz do idioma, ou a VSL da PV11 no Cash Club. */
export function linkDeEntrada(baseUrl: string, idioma: string, codigo: string, funil = ""): string {
  const raiz = String(baseUrl || "").replace(/\/+$/, "");
  if (!raiz) return "";
  const idiomaSeguro = String(idioma || "en").trim().toLowerCase();
  const aff = encodeURIComponent(String(codigo || ""));
  if (String(funil || "").trim().toLowerCase() === "cashclub") {
    return `${raiz}/${idiomaSeguro}/cta.html?aff=${aff}`;
  }
  return `${raiz}/${idiomaSeguro}/?aff=${aff}`;
}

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
  const funil = String(produto.funil || "").trim().toLowerCase();
  const vslCashClub = funil === "cashclub" && (slot === "frontpv11" || slot === "frontpv11vsl");
  const caminho = vslCashClub
    ? slot === "frontpv11vsl"
      ? `${raiz}/${produto.idioma}/pv11/vsl/`
      : `${raiz}/${produto.idioma}/cta.html`
    : SLOTS_DE_ENTRADA.has(slot)
    ? `${raiz}/${produto.idioma}/`
    : /^up[1-9]$/.test(slot)
      ? `${raiz}/${produto.idioma}/upsell/${slot}/`
      : /^cu[1-9]$/.test(slot)
        ? `${raiz}/${produto.idioma}/upsell/up${slot.slice(2)}/`
        : `${raiz}/${produto.idioma}/`;
  const parametro = cod ? `?ref=${encodeURIComponent(cod)}&src=${encodeURIComponent(cod)}` : "";
  return `${caminho}${parametro}`;
}
