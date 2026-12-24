import { sql } from "./db";
import { garantirSchema } from "./schema";
import { FUSO_VENDAS } from "./filtro-vendas";
import { variacaoPeriodo } from "./analise-pais";
import { periodoPadrao, type PeriodoVendas } from "./periodo-vendas";
import { codigosDoAfiliado } from "./consulta-vendas";

/**
 * Desempenho do afiliado.
 *
 * A venda chega com o código de atribuição em `vendas.codigo`, que é o mesmo
 * código gravado em `afiliado_codigos` (por produto). O casamento é por código,
 * não por e-mail: o e-mail do checkout é do comprador.
 *
 * `pago` considera `approved` e `completed`: a PerfectPay usa os dois para
 * venda aprovada, e só `approved` deixava venda concluída fora do total.
 */

const PAGO = ["approved", "completed"];

export type SerieAfiliado = { dia: string; vendas: number; comissao: number };

export type Desempenho = {
  vendas: number;
  receita: number;
  comissao: number;
  ticket: number;
  pendentes: number;
  ultimos7: number;
  variacaoVendas: number | null;
  variacaoComissao: number | null;
  moeda: string;
  temCodigo: boolean;
  serie: SerieAfiliado[];
};

const VAZIO: Desempenho = {
  vendas: 0,
  receita: 0,
  comissao: 0,
  ticket: 0,
  pendentes: 0,
  ultimos7: 0,
  variacaoVendas: null,
  variacaoComissao: null,
  moeda: "BRL",
  temCodigo: false,
  serie: [],
};

async function agregar(codigos: string[], de: string, ate: string) {
  const r = await sql<{
    vendas: string;
    receita: string;
    comissao: string;
    pendentes: string;
    moeda: string | null;
  }>(
    `SELECT
       count(*) FILTER (WHERE status = ANY($2::text[])) AS vendas,
       COALESCE(sum(valor) FILTER (WHERE status = ANY($2::text[])), 0) AS receita,
       COALESCE(sum(comissao) FILTER (WHERE status = ANY($2::text[])), 0) AS comissao,
       count(*) FILTER (WHERE status = 'pending') AS pendentes,
       (array_agg(moeda) FILTER (WHERE moeda IS NOT NULL))[1] AS moeda
     FROM vendas
     WHERE codigo = ANY($1::text[])
       AND criado_em >= (($3::date)::timestamp AT TIME ZONE '${FUSO_VENDAS}')
       AND criado_em < ((($4::date + 1)::timestamp) AT TIME ZONE '${FUSO_VENDAS}')`,
    [codigos, PAGO, de, ate],
  );
  const l = r[0];
  const vendas = Number(l?.vendas || 0);
  const receita = Number(l?.receita || 0);
  return {
    vendas,
    receita,
    comissao: Number(l?.comissao || 0),
    ticket: vendas > 0 ? receita / vendas : 0,
    pendentes: Number(l?.pendentes || 0),
    moeda: l?.moeda || "BRL",
  };
}

async function serieAfiliado(codigos: string[], de: string, ate: string): Promise<SerieAfiliado[]> {
  const rows = await sql<{ dia: string; vendas: number; comissao: string }>(
    `SELECT (criado_em AT TIME ZONE '${FUSO_VENDAS}')::date::text AS dia,
            count(*)::int AS vendas,
            COALESCE(sum(comissao), 0) AS comissao
       FROM vendas
      WHERE codigo = ANY($1::text[])
        AND status = ANY($2::text[])
        AND criado_em >= (($3::date)::timestamp AT TIME ZONE '${FUSO_VENDAS}')
        AND criado_em < ((($4::date + 1)::timestamp) AT TIME ZONE '${FUSO_VENDAS}')
      GROUP BY 1
      ORDER BY 1`,
    [codigos, PAGO, de, ate],
  );
  const porDia = new Map(rows.map((r) => [r.dia, r]));
  const serie: SerieAfiliado[] = [];
  let cursor = de;
  while (cursor <= ate) {
    const atual = porDia.get(cursor);
    serie.push({
      dia: cursor,
      vendas: Number(atual?.vendas || 0),
      comissao: Number(atual?.comissao || 0),
    });
    const [ano, mes, dia] = cursor.split("-").map(Number);
    cursor = new Date(Date.UTC(ano, mes - 1, dia + 1)).toISOString().slice(0, 10);
  }
  return serie;
}

export async function desempenhoDoAfiliado(
  afiliadoId: number,
  periodo: PeriodoVendas = periodoPadrao(),
): Promise<Desempenho> {
  await garantirSchema();
  const id = Number(afiliadoId) || 0;
  if (!id) return VAZIO;

  const lista = await codigosDoAfiliado(id);
  if (!lista.length) return VAZIO;

  const [atual, anterior, serie] = await Promise.all([
    agregar(lista, periodo.de, periodo.ate),
    agregar(lista, periodo.anteriorDe, periodo.anteriorAte),
    serieAfiliado(lista, periodo.de, periodo.ate),
  ]);

  const janela7 = periodo.dias >= 7 ? 7 : periodo.dias;
  const de7 = janela7 === periodo.dias ? periodo.de : periodo.ate;
  let inicio7 = de7;
  if (janela7 > 1) {
    const [ano, mes, dia] = periodo.ate.split("-").map(Number);
    inicio7 = new Date(Date.UTC(ano, mes - 1, dia - (janela7 - 1))).toISOString().slice(0, 10);
  }
  const recente = await agregar(lista, inicio7 < periodo.de ? periodo.de : inicio7, periodo.ate);

  return {
    vendas: atual.vendas,
    receita: atual.receita,
    comissao: atual.comissao,
    ticket: atual.ticket,
    pendentes: atual.pendentes,
    ultimos7: recente.vendas,
    variacaoVendas: variacaoPeriodo(atual.vendas, anterior.vendas),
    variacaoComissao: variacaoPeriodo(atual.comissao, anterior.comissao),
    moeda: atual.moeda,
    temCodigo: true,
    serie,
  };
}
