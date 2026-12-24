import { sql } from "./db";
import { FUSO_VENDAS } from "./filtro-vendas";
import { garantirSchema } from "./schema";
import type { PeriodoVendas } from "./periodo-vendas";
import { classificarOrigem, ROTULO_ORIGEM, type OrigemVenda } from "./rotulo-afiliado";

const STATUS_ADMIN = ["approved"];
const STATUS_AFILIADO = ["approved", "completed"];

export type FatiaContagem = { chave: string; rotulo: string; vendas: number; valor: number };

export type RecorteVendasAdmin = {
  status: FatiaContagem[];
  produtos: FatiaContagem[];
  origemCanal: { afiliado: FatiaContagem; direto: FatiaContagem };
  campanhas: FatiaContagem[];
};

export type VendaRecente = {
  pedido: string;
  nome: string | null;
  email: string | null;
  produto: string | null;
  valor: string;
  status: string;
  criado_em: string;
};

const ROTULO_STATUS: Record<string, string> = {
  approved: "Aprovadas",
  completed: "Concluídas",
  abandoned: "Abandonadas",
  cancelled: "Canceladas",
  canceled: "Canceladas",
  refunded: "Devolvidas",
  chargeback: "Chargeback",
  pending: "Pendentes",
  waiting_payment: "Aguardando",
};

function predicado(params: unknown[], de: string, ate: string, coluna = "criado_em"): string {
  params.push(de);
  const iDe = params.length;
  params.push(ate);
  const iAte = params.length;
  return `${coluna} >= (($${iDe}::date)::timestamp AT TIME ZONE '${FUSO_VENDAS}')
      AND ${coluna} < ((($${iAte}::date + 1)::timestamp) AT TIME ZONE '${FUSO_VENDAS}')`;
}

function fatia(chave: string, rotulo: string, vendas: number, valor: number): FatiaContagem {
  return { chave, rotulo, vendas, valor };
}

export async function recorteVendasAdmin(periodo: PeriodoVendas): Promise<RecorteVendasAdmin> {
  await garantirSchema();

  const paramsStatus: unknown[] = [];
  const janelaStatus = predicado(paramsStatus, periodo.de, periodo.ate);
  const statusRows = await sql<{ status: string; vendas: number; valor: string }>(
    `SELECT CASE WHEN status = 'canceled' THEN 'cancelled' ELSE status END AS status,
            count(*)::int AS vendas,
            COALESCE(sum(valor), 0) AS valor
       FROM vendas
      WHERE ${janelaStatus}
      GROUP BY 1
      ORDER BY vendas DESC`,
    paramsStatus,
  );

  function paramsPagos() {
    const params: unknown[] = [STATUS_ADMIN];
    const janela = predicado(params, periodo.de, periodo.ate);
    return { params, janela };
  }
  const produtosQ = paramsPagos();
  const canalQ = paramsPagos();
  const campanhasQ = paramsPagos();
  const [produtos, canal, campanhas] = await Promise.all([
    sql<{ chave: string; rotulo: string; vendas: number; valor: string }>(
      `SELECT COALESCE(NULLIF(btrim(product_code), ''), NULLIF(btrim(produto), ''), 'sem-produto') AS chave,
              COALESCE(NULLIF(btrim(produto), ''), NULLIF(btrim(product_code), ''), 'Sem produto') AS rotulo,
              count(*)::int AS vendas,
              COALESCE(sum(valor), 0) AS valor
         FROM vendas
        WHERE status = ANY($1::text[])
          AND ${produtosQ.janela}
        GROUP BY 1, 2
        ORDER BY valor DESC
        LIMIT 5`,
      produtosQ.params,
    ),
    sql<{ afiliado_vendas: number; afiliado_valor: string; direto_vendas: number; direto_valor: string }>(
      `SELECT count(*) FILTER (WHERE codigo IS NOT NULL AND btrim(codigo) <> '')::int AS afiliado_vendas,
              COALESCE(sum(valor) FILTER (WHERE codigo IS NOT NULL AND btrim(codigo) <> ''), 0) AS afiliado_valor,
              count(*) FILTER (WHERE codigo IS NULL OR btrim(codigo) = '')::int AS direto_vendas,
              COALESCE(sum(valor) FILTER (WHERE codigo IS NULL OR btrim(codigo) = ''), 0) AS direto_valor
         FROM vendas
        WHERE status = ANY($1::text[])
          AND ${canalQ.janela}`,
      canalQ.params,
    ),
    sql<{ chave: string; vendas: number; valor: string }>(
      `SELECT COALESCE(NULLIF(btrim(funil), ''), 'sem-campanha') AS chave,
              count(*)::int AS vendas,
              COALESCE(sum(valor), 0) AS valor
         FROM vendas
        WHERE status = ANY($1::text[])
          AND ${campanhasQ.janela}
        GROUP BY 1
        ORDER BY valor DESC
        LIMIT 5`,
      campanhasQ.params,
    ),
  ]);

  const canalLinha = canal[0];
  return {
    status: statusRows.map((r) =>
      fatia(r.status, ROTULO_STATUS[r.status] || r.status, Number(r.vendas) || 0, Number(r.valor) || 0),
    ),
    produtos: produtos.map((r) => fatia(r.chave, r.rotulo, Number(r.vendas) || 0, Number(r.valor) || 0)),
    origemCanal: {
      afiliado: fatia("afiliado", "Afiliado", Number(canalLinha?.afiliado_vendas || 0), Number(canalLinha?.afiliado_valor || 0)),
      direto: fatia("direto", "Direto", Number(canalLinha?.direto_vendas || 0), Number(canalLinha?.direto_valor || 0)),
    },
    campanhas: campanhas.map((r) =>
      fatia(r.chave, r.chave === "sem-campanha" ? "Sem campanha" : r.chave, Number(r.vendas) || 0, Number(r.valor) || 0),
    ),
  };
}

export async function topProdutosAdmin(periodo: PeriodoVendas): Promise<FatiaContagem[]> {
  const recorte = await recorteVendasAdmin(periodo);
  return recorte.produtos;
}

export async function origemVendasAdmin(periodo: PeriodoVendas): Promise<FatiaContagem[]> {
  await garantirSchema();
  const params: unknown[] = [STATUS_ADMIN];
  const janela = predicado(params, periodo.de, periodo.ate);
  const rows = await sql<{ fonte: string | null; vendas: number; valor: string }>(
    `SELECT NULLIF(btrim(COALESCE(
              payload #>> '{metadata,utm_source}',
              payload #>> '{utm_source}',
              ''
            )), '') AS fonte,
            count(*)::int AS vendas,
            COALESCE(sum(valor), 0) AS valor
       FROM vendas
      WHERE status = ANY($1::text[])
        AND ${janela}
      GROUP BY 1`,
    params,
  );
  const mapa = new Map<OrigemVenda, { vendas: number; valor: number }>([
    ["facebook", { vendas: 0, valor: 0 }],
    ["sem_origem", { vendas: 0, valor: 0 }],
    ["outras", { vendas: 0, valor: 0 }],
  ]);
  for (const r of rows) {
    const chave = classificarOrigem(r.fonte);
    const atual = mapa.get(chave)!;
    atual.vendas += Number(r.vendas) || 0;
    atual.valor += Number(r.valor) || 0;
  }
  return (["facebook", "sem_origem", "outras"] as OrigemVenda[]).map((chave) =>
    fatia(chave, ROTULO_ORIGEM[chave], mapa.get(chave)!.vendas, mapa.get(chave)!.valor),
  );
}

export async function ultimasVendasDoPeriodo(periodo: PeriodoVendas, limite = 8): Promise<VendaRecente[]> {
  await garantirSchema();
  const params: unknown[] = [];
  const janela = predicado(params, periodo.de, periodo.ate);
  params.push(limite);
  return sql<VendaRecente>(
    `SELECT pedido, email, nome, produto, valor, status, criado_em
       FROM vendas
      WHERE ${janela}
      ORDER BY criado_em DESC
      LIMIT $${params.length}`,
    params,
  );
}

export async function topProdutosAfiliado(codigos: string[], periodo: PeriodoVendas): Promise<FatiaContagem[]> {
  await garantirSchema();
  if (!codigos.length) return [];
  const params: unknown[] = [STATUS_AFILIADO, codigos];
  const janela = predicado(params, periodo.de, periodo.ate);
  const rows = await sql<{ chave: string; rotulo: string; vendas: number; valor: string }>(
    `SELECT COALESCE(NULLIF(btrim(product_code), ''), NULLIF(btrim(produto), ''), 'sem-produto') AS chave,
            COALESCE(NULLIF(btrim(produto), ''), NULLIF(btrim(product_code), ''), 'Sem produto') AS rotulo,
            count(*)::int AS vendas,
            COALESCE(sum(comissao), 0) AS valor
       FROM vendas
      WHERE status = ANY($1::text[])
        AND codigo = ANY($2::text[])
        AND ${janela}
      GROUP BY 1, 2
      ORDER BY valor DESC
      LIMIT 5`,
    params,
  );
  return rows.map((r) => fatia(r.chave, r.rotulo, Number(r.vendas) || 0, Number(r.valor) || 0));
}

export async function ultimasVendasAfiliado(
  codigos: string[],
  periodo: PeriodoVendas,
  limite = 8,
): Promise<VendaRecente[]> {
  await garantirSchema();
  if (!codigos.length) return [];
  const params: unknown[] = [codigos];
  const janela = predicado(params, periodo.de, periodo.ate);
  params.push(limite);
  return sql<VendaRecente>(
    `SELECT pedido, email, nome, produto, valor, status, criado_em
       FROM vendas
      WHERE codigo = ANY($1::text[])
        AND ${janela}
      ORDER BY criado_em DESC
      LIMIT $${params.length}`,
    params,
  );
}

export async function recorteVendasAfiliado(codigos: string[], periodo: PeriodoVendas) {
  await garantirSchema();
  if (!codigos.length) {
    return { status: [] as FatiaContagem[], produtos: [] as FatiaContagem[] };
  }
  const paramsStatus: unknown[] = [codigos];
  const janelaStatus = predicado(paramsStatus, periodo.de, periodo.ate);
  const statusRows = await sql<{ status: string; vendas: number; valor: string }>(
    `SELECT CASE WHEN status = 'canceled' THEN 'cancelled' ELSE status END AS status,
            count(*)::int AS vendas,
            COALESCE(sum(valor), 0) AS valor
       FROM vendas
      WHERE codigo = ANY($1::text[])
        AND ${janelaStatus}
      GROUP BY 1
      ORDER BY vendas DESC`,
    paramsStatus,
  );
  const produtos = await topProdutosAfiliado(codigos, periodo);
  return {
    status: statusRows.map((r) =>
      fatia(r.status, ROTULO_STATUS[r.status] || r.status, Number(r.vendas) || 0, Number(r.valor) || 0),
    ),
    produtos,
  };
}
