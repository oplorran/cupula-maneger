import { sql } from "./db";
import { FUSO_VENDAS } from "./filtro-vendas";
import { garantirSchema } from "./schema";
import type { PeriodoVendas } from "./periodo-vendas";
import { variacaoPeriodo } from "./analise-pais";

const STATUS_ADMIN = ["approved"];

export type SerieDia = { dia: string; vendas: number; receita: number; comissao: number };

export type KpisAdmin = {
  vendas: number;
  receita: number;
  ticket: number;
  comissao: number;
  liquido: number;
  receitaAnterior: number;
  vendasAnterior: number;
  variacaoVendas: number | null;
  variacaoReceita: number | null;
  variacaoComissao: number | null;
  serie: SerieDia[];
};

export type RankingAfiliado = {
  afiliadoId: number;
  nome: string | null;
  email: string | null;
  vendas: number;
  comissao: number;
};

function predicadoPeriodo(params: unknown[], de: string, ate: string, coluna = "criado_em"): string {
  params.push(de);
  const iDe = params.length;
  params.push(ate);
  const iAte = params.length;
  return `${coluna} >= (($${iDe}::date)::timestamp AT TIME ZONE '${FUSO_VENDAS}')
      AND ${coluna} < ((($${iAte}::date + 1)::timestamp) AT TIME ZONE '${FUSO_VENDAS}')`;
}

async function agregarAdmin(de: string, ate: string) {
  const params: unknown[] = [STATUS_ADMIN];
  const periodo = predicadoPeriodo(params, de, ate);
  const [linha] = await sql<{ vendas: number; receita: string; ticket: string; comissao: string }>(
    `SELECT count(*)::int AS vendas,
            COALESCE(sum(valor), 0) AS receita,
            COALESCE(avg(valor), 0) AS ticket,
            COALESCE(sum(comissao) FILTER (
              WHERE codigo IS NOT NULL AND btrim(codigo) <> ''
            ), 0) AS comissao
       FROM vendas
      WHERE status = ANY($1::text[])
        AND ${periodo}`,
    params,
  );
  const receita = Number(linha?.receita || 0);
  const comissao = Number(linha?.comissao || 0);
  return {
    vendas: Number(linha?.vendas || 0),
    receita,
    ticket: Number(linha?.ticket || 0),
    comissao,
    liquido: receita - comissao,
  };
}

async function serieAdmin(de: string, ate: string): Promise<SerieDia[]> {
  const params: unknown[] = [STATUS_ADMIN];
  const periodo = predicadoPeriodo(params, de, ate);
  const rows = await sql<{ dia: string; vendas: number; receita: string; comissao: string }>(
    `SELECT (criado_em AT TIME ZONE '${FUSO_VENDAS}')::date::text AS dia,
            count(*)::int AS vendas,
            COALESCE(sum(valor), 0) AS receita,
            COALESCE(sum(comissao) FILTER (
              WHERE codigo IS NOT NULL AND btrim(codigo) <> ''
            ), 0) AS comissao
       FROM vendas
      WHERE status = ANY($1::text[])
        AND ${periodo}
      GROUP BY 1
      ORDER BY 1`,
    params,
  );
  const porDia = new Map(rows.map((r) => [r.dia, r]));
  const serie: SerieDia[] = [];
  let cursor = de;
  while (cursor <= ate) {
    const atual = porDia.get(cursor);
    serie.push({
      dia: cursor,
      vendas: Number(atual?.vendas || 0),
      receita: Number(atual?.receita || 0),
      comissao: Number(atual?.comissao || 0),
    });
    const [ano, mes, dia] = cursor.split("-").map(Number);
    cursor = new Date(Date.UTC(ano, mes - 1, dia + 1)).toISOString().slice(0, 10);
  }
  return serie;
}

export async function kpisAdminDoPeriodo(periodo: PeriodoVendas): Promise<KpisAdmin> {
  await garantirSchema();
  const [atual, anterior, serie] = await Promise.all([
    agregarAdmin(periodo.de, periodo.ate),
    agregarAdmin(periodo.anteriorDe, periodo.anteriorAte),
    serieAdmin(periodo.de, periodo.ate),
  ]);
  return {
    ...atual,
    receitaAnterior: anterior.receita,
    vendasAnterior: anterior.vendas,
    variacaoVendas: variacaoPeriodo(atual.vendas, anterior.vendas),
    variacaoReceita: variacaoPeriodo(atual.receita, anterior.receita),
    variacaoComissao: variacaoPeriodo(atual.comissao, anterior.comissao),
    serie,
  };
}

export async function rankingAfiliadosDoPeriodo(periodo: PeriodoVendas): Promise<RankingAfiliado[]> {
  await garantirSchema();
  const params: unknown[] = [STATUS_ADMIN];
  const janela = predicadoPeriodo(params, periodo.de, periodo.ate, "v.criado_em");
  const rows = await sql<{
    afiliado_id: number;
    nome: string | null;
    email: string | null;
    vendas: number;
    comissao: string;
  }>(
    `WITH donos AS (
       SELECT DISTINCT ON (lower(c.codigo))
              lower(c.codigo) AS codigo,
              c.afiliado_id
         FROM afiliado_codigos c
        WHERE c.codigo IS NOT NULL AND btrim(c.codigo) <> ''
        ORDER BY lower(c.codigo), c.id
     )
     SELECT a.id AS afiliado_id,
            a.nome,
            a.email,
            count(*)::int AS vendas,
            COALESCE(sum(v.comissao), 0) AS comissao
       FROM vendas v
       JOIN donos d ON d.codigo = lower(v.codigo)
       JOIN afiliados a ON a.id = d.afiliado_id
      WHERE v.status = ANY($1::text[])
        AND v.codigo IS NOT NULL
        AND btrim(v.codigo) <> ''
        AND ${janela}
      GROUP BY a.id, a.nome, a.email
      ORDER BY vendas DESC, comissao DESC
      LIMIT 5`,
    params,
  );
  return rows.map((r) => ({
    afiliadoId: Number(r.afiliado_id),
    nome: r.nome,
    email: r.email,
    vendas: Number(r.vendas) || 0,
    comissao: Number(r.comissao) || 0,
  }));
}
