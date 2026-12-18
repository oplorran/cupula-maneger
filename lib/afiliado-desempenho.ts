import { sql } from "./db";
import { garantirSchema } from "./schema";

/**
 * Desempenho do afiliado.
 *
 * O painel do afiliado só mostrava link, domínio e pixel. Quem divulga precisa
 * da resposta mais básica: vendeu? quanto? quanto vou receber? Sem isso o
 * afiliado não tem motivo para voltar ao painel e cobra o produtor no WhatsApp.
 *
 * A venda chega com o código de atribuição em `vendas.codigo`, que é o mesmo
 * código gravado em `afiliado_codigos` (por produto). O casamento é por código,
 * não por e-mail: o e-mail do checkout é do comprador.
 *
 * `pago` considera `approved` e `completed`: a PerfectPay usa os dois para
 * venda aprovada, e só `approved` deixava venda concluída fora do total.
 */

const PAGO = ["approved", "completed"];

export type Desempenho = {
  /** Vendas aprovadas dentro da janela. */
  vendas: number;
  /** Soma de `valor` das vendas aprovadas. */
  receita: number;
  /** Soma de `comissao` — o que o afiliado recebe. */
  comissao: number;
  /** Cobranças iniciadas e ainda não pagas na janela. */
  pendentes: number;
  /** Vendas aprovadas nos últimos 7 dias, para leitura de tendência. */
  ultimos7: number;
  moeda: string;
  /** Há código cadastrado? Sem código não existe venda atribuída. */
  temCodigo: boolean;
};

export async function desempenhoDoAfiliado(afiliadoId: number, dias = 30): Promise<Desempenho> {
  await garantirSchema();
  const id = Number(afiliadoId) || 0;
  const janela = Math.min(365, Math.max(1, Math.trunc(Number(dias) || 30)));

  if (!id) return { vendas: 0, receita: 0, comissao: 0, pendentes: 0, ultimos7: 0, moeda: "BRL", temCodigo: false };

  const codigos = await sql<{ codigo: string }>(
    `SELECT DISTINCT codigo FROM afiliado_codigos WHERE afiliado_id = $1`,
    [id],
  );
  if (!codigos.length) {
    return { vendas: 0, receita: 0, comissao: 0, pendentes: 0, ultimos7: 0, moeda: "BRL", temCodigo: false };
  }
  const lista = codigos.map((c) => c.codigo);

  const r = await sql<{
    vendas: string; receita: string; comissao: string; pendentes: string; ultimos7: string; moeda: string | null;
  }>(
    `SELECT
       count(*) FILTER (WHERE status = ANY($2::text[])) AS vendas,
       COALESCE(sum(valor) FILTER (WHERE status = ANY($2::text[])), 0) AS receita,
       COALESCE(sum(comissao) FILTER (WHERE status = ANY($2::text[])), 0) AS comissao,
       count(*) FILTER (WHERE status = 'pending') AS pendentes,
       count(*) FILTER (WHERE status = ANY($2::text[]) AND criado_em >= now() - interval '7 days') AS ultimos7,
       (array_agg(moeda) FILTER (WHERE moeda IS NOT NULL))[1] AS moeda
     FROM vendas
     WHERE codigo = ANY($1::text[]) AND criado_em >= now() - ($3 || ' days')::interval`,
    [lista, PAGO, String(janela)],
  );

  const l = r[0];
  return {
    vendas: Number(l?.vendas || 0),
    receita: Number(l?.receita || 0),
    comissao: Number(l?.comissao || 0),
    pendentes: Number(l?.pendentes || 0),
    ultimos7: Number(l?.ultimos7 || 0),
    moeda: l?.moeda || "BRL",
    temCodigo: true,
  };
}
