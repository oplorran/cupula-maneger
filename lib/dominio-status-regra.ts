export function dominioAtivoNaCupula(status: string) {
  const s = String(status || "").trim().toLowerCase();
  return s === "active" || s === "ativo";
}

export function dominioLigadoAoSite(siteAtual: string, slugSite: string) {
  const site = String(siteAtual || "").trim().toLowerCase();
  const slug = String(slugSite || "").trim().toLowerCase();
  return Boolean(slug) && site === slug;
}

/** Só religa domínio solto ou já ligado ao mesmo site. Não tira host de outro funil. */
export function podeReligarDominio(siteAtual: string, slugSite: string) {
  const site = String(siteAtual || "").trim().toLowerCase();
  const slug = String(slugSite || "").trim().toLowerCase();
  if (!slug) return false;
  return !site || site === slug;
}

export function statusDominioPublicado(dnsAtivo: boolean, ligado: boolean) {
  return dnsAtivo && ligado ? "ativo" : "pendente";
}
