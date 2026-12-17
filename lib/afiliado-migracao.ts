import { sql } from "./db";
import { normalizarSlot, plataformaDoCodigo } from "./afiliado-codigos";

/**
 * Leva o código legado do cadastro (`codigo`, `codigo_perfectpay`) para
 * `afiliado_codigos`, como coringa do funil/idioma que o domínio do afiliado
 * usa.
 *
 * Antes desta tabela o afiliado tinha UM código e ele valia para o funil
 * inteiro. Isso continua valendo como coringa, então a migração não muda nenhum
 * comportamento: só dá escopo ao que já existia, para o painel mostrar de onde
 * o código vem e permitir o código por produto. Idempotente.
 *
 * Só migra afiliado que tem domínio — sem domínio não há funil/idioma onde
 * pendurar o código, e o coringa ficaria órfão.
 */
export async function migrarCodigosLegados(): Promise<number> {
  // NÃO chama `garantirSchema()`: esta função roda de dentro do `criar()` do
  // schema, e `garantirSchema()` esperaria a própria promise em andamento
  // (deadlock). Quem chama de fora deve garantir o schema antes.
  const pendentes = await sql<{
    afiliado_id: number;
    host: string;
    funil: string;
    codigo: string | null;
    codigo_perfectpay: string | null;
  }>(
    `SELECT a.id AS afiliado_id, d.host, d.funil, a.codigo, a.codigo_perfectpay
       FROM afiliados a
       JOIN afiliado_dominios d ON d.afiliado_id = a.id
      WHERE COALESCE(a.codigo, '') <> '' OR COALESCE(a.codigo_perfectpay, '') <> ''`,
  );

  let gravados = 0;
  for (const p of pendentes) {
    const funil = String(p.funil || "").trim().toLowerCase();
    if (!funil) continue;
    // O domínio não diz o idioma; 'en' é o mercado que o cadastro legado
    // atendia e o que o resto do sistema usa como padrão.
    const idioma = "en";
    const pares: Array<[string, string]> = [];
    if (p.codigo_perfectpay) pares.push([p.codigo_perfectpay, "perfectpay"]);
    if (p.codigo) pares.push([p.codigo, "paggins"]);

    for (const [codigo, esperada] of pares) {
      const plataforma = plataformaDoCodigo(codigo);
      if (!plataforma || plataforma !== esperada) continue;
      const limpo = codigo.trim().toUpperCase();
      // Já existe para este afiliado/funil/idioma como coringa? Nada a fazer.
      const ja = await sql<{ id: number }>(
        `SELECT id FROM afiliado_codigos
          WHERE afiliado_id = $1 AND funil = $2 AND idioma = $3
            AND slot = '' AND plataforma = $4 AND codigo = $5 LIMIT 1`,
        [Number(p.afiliado_id), funil, idioma, plataforma, limpo],
      );
      if (ja[0]) continue;
      // Conflito de unicidade (código já usado por outro) é ignorado: o
      // cadastro legado continua valendo como último recurso.
      await sql(
        `INSERT INTO afiliado_codigos (afiliado_id, funil, idioma, slot, plataforma, codigo)
         VALUES ($1,$2,$3,'',$4,$5)
         ON CONFLICT (afiliado_id, funil, idioma, slot, plataforma) DO NOTHING`,
        [Number(p.afiliado_id), funil, idioma, plataforma, limpo],
      ).catch(() => []);
      gravados++;
    }
  }
  return gravados;
}

/** Slot válido para gravação manual (evita 'UP 1', 'Front ' etc.). */
export function slotLimpo(v: unknown): string {
  return normalizarSlot(v);
}
