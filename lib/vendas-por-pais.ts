import { sql } from "./db";
import { garantirSchema } from "./schema";
import { FUSO_VENDAS } from "./filtro-vendas";
import {
  montarAnalise,
  type AnaliseVendasPais,
  type LinhaPais,
} from "./analise-pais";
import { periodoPadrao, type PeriodoVendas } from "./periodo-vendas";

export type {
  AnaliseVendasPais,
  FatiaPais,
  LinhaPais,
  MarcadorGlobo,
} from "./analise-pais";
export { montarAnalise, TOP_PAISES, variacaoPeriodo } from "./analise-pais";

/**
 * Análise geográfica das vendas pagas.
 *
 * O país não tem coluna própria: vive em payload.customer.country.
 * A lista de vendas tem teto; este recorte agrega o período inteiro no SQL.
 * Afiliado só entra com os códigos da sessão.
 */

export const STATUS_ADMIN = ["approved"] as const;
export const STATUS_AFILIADO = ["approved", "completed"] as const;

type Consulta = {
  status: readonly string[];
  codigos?: string[];
};

async function consultarPeriodo(consulta: Consulta, de: string, ate: string): Promise<LinhaPais[]> {
  const params: unknown[] = [consulta.status, de, ate];
  let filtroCodigo = "";
  if (consulta.codigos) {
    params.push(consulta.codigos);
    filtroCodigo = `AND codigo = ANY($${params.length}::text[])`;
  }

  const rows = await sql<{ pais: string | null; vendas: number; valor: string }>(
    `SELECT upper(btrim(payload #>> '{customer,country}')) AS pais,
            count(*)::int AS vendas,
            COALESCE(sum(valor), 0) AS valor
       FROM vendas
      WHERE status = ANY($1::text[])
        AND criado_em >= (($2::date)::timestamp AT TIME ZONE '${FUSO_VENDAS}')
        AND criado_em < ((($3::date + 1)::timestamp) AT TIME ZONE '${FUSO_VENDAS}')
        ${filtroCodigo}
      GROUP BY 1`,
    params,
  );

  return rows.map((r) => ({
    pais: r.pais,
    vendas: Number(r.vendas) || 0,
    valor: Number(r.valor) || 0,
  }));
}

async function analisar(consulta: Consulta, periodo = periodoPadrao()): Promise<AnaliseVendasPais> {
  await garantirSchema();
  if (consulta.codigos && !consulta.codigos.length) {
    return montarAnalise([], 0, periodo.dias);
  }

  const [atual, anterior] = await Promise.all([
    consultarPeriodo(consulta, periodo.de, periodo.ate),
    consultarPeriodo(consulta, periodo.anteriorDe, periodo.anteriorAte),
  ]);
  const receitaAnterior = anterior.reduce((s, l) => s + l.valor, 0);
  return montarAnalise(atual, receitaAnterior, periodo.dias);
}

export async function analiseVendasPaisAdmin(periodo?: PeriodoVendas): Promise<AnaliseVendasPais> {
  return analisar({ status: STATUS_ADMIN }, periodo);
}

export async function analiseVendasPaisAfiliado(codigos: string[], periodo?: PeriodoVendas): Promise<AnaliseVendasPais> {
  return analisar({ status: STATUS_AFILIADO, codigos }, periodo);
}
