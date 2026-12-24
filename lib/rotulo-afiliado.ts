/**
 * Rótulo de pessoa no ranking e na tabela.
 *
 * O código PPA não identifica a pessoa na tela. Sem nome e sem e-mail,
 * não inventamos um nome.
 */
export function rotuloAfiliado(nome?: string | null, email?: string | null): string | null {
  const n = String(nome || "").trim();
  if (n) return n;
  const e = String(email || "").trim();
  if (e) return e;
  return null;
}

export function codigoAtribuido(codigo?: string | null): boolean {
  return Boolean(String(codigo || "").trim());
}

export type OrigemVenda = "facebook" | "sem_origem" | "outras";

export function classificarOrigem(fonte?: string | null): OrigemVenda {
  const s = String(fonte || "").trim().toLowerCase();
  if (!s) return "sem_origem";
  if (
    s === "fb" ||
    s === "ig" ||
    s === "meta" ||
    s === "facebook" ||
    s === "instagram" ||
    s.includes("facebook") ||
    s.includes("instagram")
  ) {
    return "facebook";
  }
  return "outras";
}

export const ROTULO_ORIGEM: Record<OrigemVenda, string> = {
  facebook: "Facebook",
  sem_origem: "Sem origem",
  outras: "Outras",
};
