/**
 * Identidade do afiliado no CAPI de página.
 *
 * O pixel do produto só resolve com o código do afiliado. Alguns funis ainda
 * mandam o evento sem `aff` no corpo, mas a URL da visita traz `?aff=` ou `?ref=`.
 * `content_name` é rótulo de página (`Phone Capture`), não slot de checkout.
 */

export function affDaUrl(url: string | null | undefined): string {
  try {
    const u = new URL(String(url || ""));
    return String(u.searchParams.get("aff") || u.searchParams.get("ref") || "").trim();
  } catch {
    return "";
  }
}

export function affDoEvento(affBody: string | null | undefined, url: string | null | undefined): string {
  return String(affBody || "").trim() || affDaUrl(url);
}

export function slotDoEvento(slotBody: string | null | undefined, pagina: string | null | undefined): string {
  const slot = String(slotBody || "").trim().toLowerCase();
  if (slot) return slot;
  const caminho = String(pagina || "").trim().toLowerCase();
  const upsell = caminho.match(/(?:^|\/)(?:upsell\/)?(up\d+)(?:\/|$)/);
  if (upsell) return upsell[1];
  if (/(?:^|\/)light(?:\/|$)/.test(caminho)) return "light";
  return "front";
}
