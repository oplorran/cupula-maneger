import { sql } from "./db";
import { garantirSchema } from "./schema";

/**
 * Funil como PRODUTO do afiliado.
 *
 * O funil é um site do produtor. Para virar oferta de um afiliado, ele precisa
 * de duas coisas que o manager controla:
 *
 *  1. estar `ativo` — o admin desativa o funil e o checkout para de sair;
 *  2. estar `liberado` para AQUELE afiliado — linha em `afiliado_funis`.
 *
 * Sem (2) o gateway não recusava nada: todo afiliado via e usava todo funil
 * ativo, mesmo os que o produtor nunca liberou. A liberação é a autorização
 * que transforma o funil em produto, e é o único ponto que o funil não decide
 * — ele só consome.
 *
 * O manager não cria site nem pasta: `funis.id` é o `FUNNEL_FUNIL_ID` do site
 * publicado, e o vínculo com o site é informativo (`site_cupula`/`base_url`).
 */

export type FunilLiberado = {
  id: string;
  nome: string;
  base_url: string;
  idiomas: string[];
  ordem: number;
};

function idiomas(bruto: string | null): string[] {
  return String(bruto || "")
    .split(",")
    .map((i) => i.trim().toLowerCase())
    .filter(Boolean);
}

/** O funil existe, está ativo e está liberado para o afiliado? */
export async function afiliadoPodeFunil(afiliadoId: number, funil: string): Promise<boolean> {
  await garantirSchema();
  const rows = await sql<{ id: string }>(
    `SELECT f.id
       FROM funis f
       JOIN afiliado_funis af ON af.funil = f.id
      WHERE f.id = $1 AND f.ativo = true AND af.afiliado_id = $2 AND af.liberado = true
      LIMIT 1`,
    [String(funil || "").trim().toLowerCase(), Number(afiliadoId) || 0],
  );
  return Boolean(rows[0]);
}

/** Idem, mas a partir do código do afiliado (o gateway recebe `aff`, não id). */
export async function afiliadoPodeFunilPorCodigo(codigo: string, funil: string): Promise<boolean> {
  await garantirSchema();
  const rows = await sql<{ id: number }>(
    `SELECT a.id FROM afiliados a
      WHERE a.ativo = true
        AND (a.codigo = $1 OR a.codigo_perfectpay = $1
             OR EXISTS (SELECT 1 FROM afiliado_codigos ac
                         WHERE ac.afiliado_id = a.id AND ac.codigo = $1))
      LIMIT 1`,
    [String(codigo || "").trim().toUpperCase()],
  );
  if (!rows[0]) return false;
  return afiliadoPodeFunil(Number(rows[0].id), funil);
}

/** Só o que ele pode usar: os funis liberados, com os idiomas que publicaram. */
export async function funisDoAfiliado(afiliadoId: number): Promise<FunilLiberado[]> {
  await garantirSchema();
  const rows = await sql<{ id: string; nome: string; base_url: string; idiomas: string | null; ordem: number }>(
    `SELECT f.id, f.nome, f.base_url, f.idiomas, f.ordem
       FROM funis f
       JOIN afiliado_funis af ON af.funil = f.id
      WHERE af.afiliado_id = $1 AND af.liberado = true AND f.ativo = true
      ORDER BY f.ordem, f.nome`,
    [Number(afiliadoId) || 0],
  );
  return rows.map((r) => ({
    id: r.id,
    nome: r.nome,
    base_url: r.base_url,
    idiomas: idiomas(r.idiomas),
    ordem: Number(r.ordem) || 0,
  }));
}

/** Admin: todo funil, dizendo se está liberado para o afiliado. */
export async function liberacoesDoAfiliado(
  afiliadoId: number,
): Promise<Array<{ id: string; nome: string; ativo: boolean; idiomas: string[]; liberado: boolean }>> {
  await garantirSchema();
  const rows = await sql<{ id: string; nome: string; ativo: boolean; idiomas: string | null; liberado: boolean | null }>(
    `SELECT f.id, f.nome, f.ativo, f.idiomas, af.liberado
       FROM funis f
       LEFT JOIN afiliado_funis af ON af.funil = f.id AND af.afiliado_id = $1
      ORDER BY f.ordem, f.nome`,
    [Number(afiliadoId) || 0],
  );
  return rows.map((r) => ({
    id: r.id,
    nome: r.nome,
    ativo: Boolean(r.ativo),
    idiomas: idiomas(r.idiomas),
    liberado: Boolean(r.liberado),
  }));
}

/** Libera ou revoga. Revogar não apaga código, só fecha a porta. */
export async function liberarFunil(afiliadoId: number, funil: string, liberado: boolean): Promise<boolean> {
  await garantirSchema();
  const id = Number(afiliadoId) || 0;
  const f = String(funil || "").trim().toLowerCase();
  if (!id || !f) return false;
  if (!liberado) {
    await sql(`DELETE FROM afiliado_funis WHERE afiliado_id = $1 AND funil = $2`, [id, f]);
    return true;
  }
  await sql(
    `INSERT INTO afiliado_funis (afiliado_id, funil, liberado)
     VALUES ($1,$2,true)
     ON CONFLICT (afiliado_id, funil) DO UPDATE SET liberado = true`,
    [id, f],
  );
  return true;
}

/**
 * Link de entrada que o afiliado divulga: site do funil + idioma + código.
 *
 * É a URL da landing, não a do gateway. O gateway por slot serve para testar e
 * para o upsell; o anúncio precisa cair na página, e o funil guarda o `aff` na
 * sessão para resolver cada checkout depois.
 */
export function linkDeEntrada(baseUrl: string, idioma: string, codigo: string): string {
  const raiz = String(baseUrl || "").replace(/\/+$/, "");
  if (!raiz) return "";
  const idiomaSeguro = String(idioma || "en").trim().toLowerCase();
  return `${raiz}/${idiomaSeguro}/?aff=${encodeURIComponent(String(codigo || ""))}`;
}
