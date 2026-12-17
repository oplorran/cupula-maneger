import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

/** Hash de senha com scrypt (salt por usuario). Formato: scrypt$salt$hash. */
export function hashSenha(senha: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(senha, salt, 32).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function conferirSenha(senha: string, guardado: string): boolean {
  try {
    const partes = String(guardado || "").split("$");
    if (partes.length !== 3 || partes[0] !== "scrypt") return false;
    const [, salt, hash] = partes;
    const esperado = Buffer.from(hash, "hex");
    const obtido = scryptSync(senha, salt, esperado.length);
    return esperado.length === obtido.length && timingSafeEqual(esperado, obtido);
  } catch {
    return false;
  }
}
