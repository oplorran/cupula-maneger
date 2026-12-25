/**
 * Parâmetros da jornada que o funil precisa levar até o checkout.
 *
 * O gateway já coloca o código do afiliado (`aff` / `ref`+`src`). O resto da
 * query de entrada (UTM, fbclid, ttclid, sck) precisa sobreviver à troca de
 * página e chegar na URL de pagamento, senão a atribuição morre no meio do funil.
 */

const RESERVADOS_GATEWAY = new Set(["funil", "idioma", "slot", "produto", "pagina", "aff", "ref", "upsell", "lang"]);
const NAO_PASSAR = new Set(["modo", "previa", "robo", "px", "alvo"]);
const NAO_SOBRESCREVER = new Set(["aff", "afiliado", "afil", "ref", "src"]);

export function anexarParamsCheckout(
  urlCheckout: string,
  origem: URLSearchParams | Record<string, string | null | undefined>,
): string {
  const alvo = String(urlCheckout || "");
  if (!alvo) return alvo;
  try {
    const u = new URL(alvo);
    const pares =
      origem instanceof URLSearchParams
        ? [...origem.entries()]
        : Object.entries(origem).map(([k, v]) => [k, v == null ? "" : String(v)] as [string, string]);

    for (const [chaveBruta, valorBruto] of pares) {
      const chave = String(chaveBruta || "").trim();
      const valor = String(valorBruto || "").trim();
      if (!chave || !valor) continue;
      if (RESERVADOS_GATEWAY.has(chave) || NAO_PASSAR.has(chave)) continue;
      if (NAO_SOBRESCREVER.has(chave) && u.searchParams.has(chave)) continue;
      if (!u.searchParams.has(chave)) u.searchParams.set(chave, valor);
    }

    const sck = (origem instanceof URLSearchParams ? origem.get("sck") || origem.get("visitor_id") : origem.sck || origem.visitor_id) || "";
    if (sck && !u.searchParams.has("sck")) u.searchParams.set("sck", String(sck));

    return u.toString().replace(/%7C/gi, "|");
  } catch {
    return alvo;
  }
}
