export const SENHA_MINIMA = 8;
export const SENHA_MAXIMA = 200;
export const EMAIL_MAXIMO = 160;
export const NOME_MAXIMO = 120;

export function normalizarEmail(bruto: unknown): string {
  return String(bruto || "")
    .trim()
    .toLowerCase()
    .slice(0, EMAIL_MAXIMO);
}

export function emailValido(email: string): boolean {
  if (!email || email.length > EMAIL_MAXIMO) return false;
  if (email.includes(" ") || email.includes("..")) return false;
  const partes = email.split("@");
  return partes.length === 2 && partes[0].length > 0 && partes[1].includes(".");
}

export function nomeValido(bruto: unknown): string | null {
  const nome = String(bruto || "").trim().slice(0, NOME_MAXIMO);
  return nome ? nome : null;
}

export function senhaNovaValida(senha: string): boolean {
  return senha.length >= SENHA_MINIMA && senha.length <= SENHA_MAXIMA;
}

export function motivoDesativar(entrada: {
  alvoId: number;
  operadorId: number;
  alvoAtivo: boolean;
  adminsAtivos: number;
}): "propria_conta" | "ultimo_admin" | null {
  if (!entrada.alvoAtivo) return null;
  if (entrada.alvoId === entrada.operadorId) return "propria_conta";
  if (entrada.adminsAtivos <= 1) return "ultimo_admin";
  return null;
}
