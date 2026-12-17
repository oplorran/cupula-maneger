import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

/**
 * Criptografia dos tokens de pixel dos dominios (AES-256-GCM).
 * A chave deriva de `AUTH_SECRET`; o token nunca sai da API em claro —
 * o painel so mostra se existe (`pixelTokenSalvo`), igual ao padrao do sistema.
 */

function chave(): Buffer {
  const segredo = process.env.AUTH_SECRET || "";
  if (!segredo) throw new Error("auth_secret_ausente");
  return createHash("sha256").update(segredo).digest();
}

export function cifrar(texto: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chave(), iv);
  const dado = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  const tag = c.getAuthTag();
  return `v1.${iv.toString("base64url")}.${dado.toString("base64url")}.${tag.toString("base64url")}`;
}

export function decifrar(bruto: string): string {
  if (!bruto) return "";
  if (!bruto.startsWith("v1.")) return bruto;
  const [, iv, dado, tag] = bruto.split(".");
  if (!iv || !dado || !tag) return "";
  try {
    const d = createDecipheriv("aes-256-gcm", chave(), Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(dado, "base64url")), d.final()]).toString("utf8");
  } catch {
    return "";
  }
}

export function hashSha256(texto: string): string {
  return createHash("sha256").update(texto).digest("hex");
}

export function aleatorio(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}
