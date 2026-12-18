import { sql } from "./db";
import { garantirSchema } from "./schema";

/**
 * O `ref` do `metadata` só vale se for código de afiliado de verdade.
 *
 * Ele não é rótulo inofensivo: `codigo` decide `afiliado` e comissão na CAPI,
 * e `hostDoCodigo` escolhe o DOMÍNIO (logo o PIXEL) da venda. Um `ref` de
 * produtor ou inventado numa URL de afiliado trocaria o pixel de destino do
 * Purchase e creditaria comissão a ninguém.
 *
 * Regras (RN025): precisa começar com `PPA` e existir em `afiliado_codigos`,
 * comparado sem caixa e só na plataforma `perfectpay` — code de outra
 * plataforma não identifica venda da Perfect Pay.
 */
export async function codigoDeAfiliadoValido(codigo: string | null | undefined): Promise<string | null> {
  const c = String(codigo || "").trim().toUpperCase();
  if (!/^PPA/i.test(c)) return null;
  try {
    await garantirSchema();
    const r = await sql<{ codigo: string }>(
      `SELECT codigo FROM afiliado_codigos
        WHERE upper(codigo) = $1 AND plataforma = 'perfectpay'
        LIMIT 1`,
      [c],
    );
    return r[0] ? c : null;
  } catch {
    // Banco fora: mantém a atribuição em vez de descartar a comissão. O pixel
    // pode cair no produtor, mas a venda não perde o dono.
    return c;
  }
}
