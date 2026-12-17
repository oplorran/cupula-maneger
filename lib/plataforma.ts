/**
 * Regras de plataforma do checkout (mesmo contrato do guardnest-app):
 *  - paggins.com / api.paggins.com -> parametro `aff`
 *  - centerpag.com / perfectpay.com.br -> parametros `ref` + `src`
 *  - qualquer outro host -> nao recebe codigo de afiliado
 */

export type Plataforma = "paggins" | "perfectpay";

const PAGGINS = /(^|\.)(paggins\.com|api\.paggins\.com)$/i;
const PERFECTPAY = /(^|\.)(centerpag\.com|perfectpay\.com\.br)$/i;
const PARAMS_JA_POSTOS = ["aff", "afiliado", "afil", "ref", "src"];
const RE_CODIGO_PP = /^PPA[0-9A-Z]{3,}$/i;

export function plataformaDoLink(url: string): Plataforma | "" {
  let host = "";
  try {
    host = new URL(String(url || "")).hostname.replace(/^www\./i, "");
  } catch {
    return "";
  }
  if (PAGGINS.test(host)) return "paggins";
  if (PERFECTPAY.test(host)) return "perfectpay";
  return "";
}

export function aceitaCodigo(url: string): boolean {
  return plataformaDoLink(url) !== "";
}

export function parametrosDe(url: string): string[] {
  const p = plataformaDoLink(url);
  if (p === "paggins") return ["aff"];
  if (p === "perfectpay") return ["ref", "src"];
  return [];
}

export function jaTemCodigo(url: string): boolean {
  try {
    const u = new URL(String(url || ""));
    return PARAMS_JA_POSTOS.some((k) => u.searchParams.has(k));
  } catch {
    return false;
  }
}

export function aplicarCodigo(url: string, codigo: string, deUpsell = false): string {
  const alvo = String(url || "");
  const cod = String(codigo || "").trim();
  if (!cod || !aceitaCodigo(alvo)) return alvo;
  try {
    const u = new URL(alvo);
    if (plataformaDoLink(alvo) === "paggins") {
      if (!u.searchParams.has("aff")) u.searchParams.set("aff", cod);
      return u.toString();
    }
    const src = u.searchParams.get("src") || "";
    const srcEhCodigo = RE_CODIGO_PP.test(src);
    const ref = u.searchParams.get("ref") || "";
    if (ref && ref !== cod && srcEhCodigo) return u.toString();
    if (deUpsell && srcEhCodigo) {
      u.searchParams.set("ref", cod);
      return u.toString();
    }
    u.searchParams.set("ref", cod);
    u.searchParams.set("src", cod);
    return u.toString();
  } catch {
    return alvo;
  }
}
