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
    // Exige forma de hex antes de converter: `Buffer.from("", "hex")` e
    // `Buffer.from("zz", "hex")` devolvem buffer vazio, e buffer vazio "casa"
    // com buffer vazio — um hash corrompido aceitava QUALQUER senha.
    if (!salt || !hash || hash.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hash)) return false;
    const esperado = Buffer.from(hash, "hex");
    if (!esperado.length) return false;
    const obtido = scryptSync(senha, salt, esperado.length);
    return obtido.length === esperado.length && timingSafeEqual(esperado, obtido);
  } catch {
    return false;
  }
}
