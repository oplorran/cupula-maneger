/**
 * Montagem da URL do Robô de teste.
 *
 * Fica separado de `robo.ts` porque o teste unitário não sobe banco: a sessão
 * grava no Postgres, a URL só precisa da base do funil e dos parâmetros.
 */

const HOSTS_LOCAIS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function hostDeUrl(valor: string): string {
  try {
    return new URL(valor).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/** URL padrão do robô: origem do funil + idioma, sem query. */
export function urlPadraoDoRobo(baseUrl: string, idioma: string): string {
  const base = String(baseUrl || "").trim();
  if (!base) return "";
  const url = new URL(base);
  url.pathname = url.pathname.replace(/\/+$/, "") + "/" + (idioma || "en") + "/";
  url.search = "";
  url.hash = "";
  return url.toString();
}

/**
 * A URL pedida só entra se for http(s) e de um host do funil, de um domínio
 * ligado a ele, ou local. Sem isso o painel viraria um iframe aberto.
 */
export function urlPermitidaDoRobo(urlPedida: string, baseUrl: string, hostsExtras: string[] = []): boolean {
  let pedida: URL;
  try {
    pedida = new URL(String(urlPedida || "").trim());
  } catch {
    return false;
  }
  if (pedida.protocol !== "http:" && pedida.protocol !== "https:") return false;
  const host = pedida.hostname.toLowerCase();
  if (HOSTS_LOCAIS.has(host)) return true;
  const permitidos = new Set(
    [hostDeUrl(baseUrl), ...hostsExtras.map((h) => String(h || "").trim().toLowerCase())].filter(Boolean),
  );
  return permitidos.has(host);
}

/**
 * Monta a URL do iframe. Sem URL pedida, usa a entrada do idioma. Com URL
 * pedida, conserva caminho e parâmetros (`aff`, UTM, página) e só acrescenta
 * o que o robô precisa para se identificar.
 */
export function montarUrlRobo(entrada: {
  baseUrl: string;
  idioma: string;
  sessao: string;
  pixelId?: string;
  alvo?: string;
  ref?: string;
  urlPedida?: string;
}): string {
  const pedida = String(entrada.urlPedida || "").trim();
  const url = new URL(pedida || urlPadraoDoRobo(entrada.baseUrl, entrada.idioma));
  const q = url.searchParams;
  q.set("robo", entrada.sessao);
  if (entrada.pixelId) q.set("px", entrada.pixelId);
  if (entrada.alvo) q.set("alvo", entrada.alvo);
  if (entrada.ref && !q.get("aff") && !q.get("ref")) q.set("aff", entrada.ref);
  return url.toString();
}
