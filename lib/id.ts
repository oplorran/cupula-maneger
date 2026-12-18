/**
 * Id vindo de JSON ou query string.
 *
 * O padrão `Number(x) || 0` engolia id inválido: a consulta virava `id = 0`,
 * não achava ninguém e a resposta era sucesso — silencioso. Aqui o id é
 * validado e o chamador devolve 400.
 */
export function idValido(bruto: unknown): number | null {
  if (typeof bruto === "number") {
    return Number.isInteger(bruto) && bruto > 0 ? bruto : null;
  }
  if (typeof bruto !== "string") return null;
  const texto = bruto.trim();
  // `parseInt` aceitaria "12abc"; o Number é mais estrito, mas aceita "1e3" e
  // " 12 " — ambos indesejados num id, então conferimos o formato antes.
  if (!/^\d+$/.test(texto)) return null;
  const n = Number(texto);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}
