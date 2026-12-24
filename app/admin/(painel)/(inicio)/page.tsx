import Link from "next/link";
import { Banknote, BadgeCheck, Percent, Wallet } from "lucide-react";

import {
  Alert,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CelulaIdentidade,
  EmptyState,
  GraficoReceita,
  MetricCard,
  PageHeader,
  RankingList,
  SerieSparkline,
  StatusBadge,
} from "@/components/ui";
import { CardVendasPais } from "@/components/CardVendasPais";
import { ListaRecorte } from "@/components/FaixaRecorte";
import { SeletorPeriodo } from "@/components/SeletorPeriodo";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { kpisAdminDoPeriodo, rankingAfiliadosDoPeriodo } from "@/lib/kpis-periodo";
import { hrefComPeriodo, lerPeriodoPagina, mensagemErroPeriodo } from "@/lib/periodo-vendas";
import { origemVendasAdmin, topProdutosAdmin, ultimasVendasDoPeriodo } from "@/lib/recortes-periodo";
import { rotuloAfiliado } from "@/lib/rotulo-afiliado";
import { garantirSchema } from "@/lib/schema";
import { analiseVendasPaisAdmin } from "@/lib/vendas-por-pais";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ROTULO_STATUS: Record<string, string> = {
  approved: "aprovada",
  paid: "paga",
  completed: "concluída",
  pending: "pendente",
  waiting_payment: "aguardando",
  refunded: "devolvida",
  chargeback: "chargeback",
  cancelled: "cancelada",
  canceled: "cancelada",
  abandoned: "abandonada",
};

function dinheiro(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function textoVariacao(valor: number | null): string | undefined {
  if (valor === null) return undefined;
  return `${valor > 0 ? "+" : ""}${valor.toFixed(0)}%`;
}

function formatarDia(iso: string): string {
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");
}

export default async function AdminHome({
  searchParams,
}: {
  searchParams: Promise<{ de?: string; ate?: string }>;
}) {
  if (!(await sessaoAdmin())) return null;
  await garantirSchema();
  const leitura = lerPeriodoPagina(await searchParams);
  const periodo = leitura.periodo;

  const [dados] = await sql<{ retentativas: number }>(
    `SELECT (SELECT count(*) FROM capi_retentativas WHERE resolvido = false)::int AS retentativas`,
  );

  const [kpis, topAfiliados, analisePais, produtos, origens, ultimas] = await Promise.all([
    kpisAdminDoPeriodo(periodo),
    rankingAfiliadosDoPeriodo(periodo),
    analiseVendasPaisAdmin(periodo),
    topProdutosAdmin(periodo),
    origemVendasAdmin(periodo),
    ultimasVendasDoPeriodo(periodo),
  ]);

  const maiorVendas = Math.max(...topAfiliados.map((a) => a.vendas), 1);
  const hrefVendas = hrefComPeriodo("/admin/vendas", periodo);
  const umDia = periodo.dias === 1;
  const presetHoje = periodo.preset === "hoje";
  const dadosGrafico = kpis.serie.map((s) => ({
    rotulo: formatarDia(s.dia),
    valor: s.receita,
  }));

  return (
    <>
      <PageHeader
        titulo="Visão geral"
        descricao="Resultado do período"
      />

      <SeletorPeriodo
        key={`${periodo.de}-${periodo.ate}-${leitura.erro || ""}`}
        periodo={periodo}
        erro={mensagemErroPeriodo(leitura.erro)}
      />

      {dados?.retentativas ? (
        <Alert tom="aviso" papel="status" className="mb-4">
          {dados.retentativas} evento(s) na fila de retentativa da CAPI.{" "}
          <Link href="/admin/eventos" className="font-medium underline">
            Ver eventos
          </Link>
        </Alert>
      ) : null}

      <CardVendasPais analise={analisePais} periodoRotulo={periodo.rotulo} />

      <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          rotulo="Receita aprovada"
          valor={dinheiro(kpis.receita)}
          variacao={textoVariacao(kpis.variacaoReceita)}
          tendencia={kpis.variacaoReceita === null ? "neutro" : kpis.variacaoReceita >= 0 ? "alta" : "baixa"}
          detalhe="vs período anterior"
          tom="destaque"
          icone={<Banknote />}
          indicador={
            <SerieSparkline valores={kpis.serie.map((s) => s.receita)} className="h-10 w-full text-chart-1" />
          }
        />
        <MetricCard
          rotulo="Vendas aprovadas"
          valor={kpis.vendas}
          variacao={textoVariacao(kpis.variacaoVendas)}
          tendencia={kpis.variacaoVendas === null ? "neutro" : kpis.variacaoVendas >= 0 ? "alta" : "baixa"}
          detalhe="vs período anterior"
          icone={<BadgeCheck />}
          indicador={
            <SerieSparkline valores={kpis.serie.map((s) => s.vendas)} className="h-10 w-full text-chart-1" />
          }
        />
        <MetricCard
          rotulo="Ticket médio"
          valor={dinheiro(kpis.ticket)}
          detalhe={periodo.rotulo}
          icone={<Percent />}
        />
        <MetricCard
          rotulo="Comissão de afiliados"
          valor={dinheiro(kpis.comissao)}
          variacao={textoVariacao(kpis.variacaoComissao)}
          tendencia={kpis.variacaoComissao === null ? "neutro" : kpis.variacaoComissao >= 0 ? "alta" : "baixa"}
          detalhe={`líquido ${dinheiro(kpis.liquido)}`}
          icone={<Wallet />}
        />
      </div>

      <Card className="mb-4">
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div className="grid gap-1">
            <CardTitle>Receita no período</CardTitle>
            <p className="m-0 text-sm text-muted-foreground">{periodo.rotulo}</p>
          </div>
          <Link href={hrefVendas} className="text-sm font-medium whitespace-nowrap text-selected hover:underline">
            Ver vendas
          </Link>
        </CardHeader>
        <CardContent>
          {umDia ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="grid gap-1">
                <span className="text-xs text-muted-foreground">{presetHoje ? "Receita de hoje" : "Receita do dia"}</span>
                <span className="text-2xl font-semibold tabular-nums">{dinheiro(kpis.receita)}</span>
              </div>
              <div className="grid gap-1">
                <span className="text-xs text-muted-foreground">{presetHoje ? "Ontem" : "Dia anterior"}</span>
                <span className="text-2xl font-semibold tabular-nums">{dinheiro(kpis.receitaAnterior)}</span>
                {kpis.variacaoReceita !== null ? (
                  <span className="text-sm text-muted-foreground">
                    {textoVariacao(kpis.variacaoReceita)} {presetHoje ? "vs ontem" : "vs dia anterior"}
                  </span>
                ) : null}
              </div>
            </div>
          ) : (
            <GraficoReceita
              dados={dadosGrafico}
              descricao={`Receita aprovada por dia em ${periodo.rotulo}`}
            />
          )}
        </CardContent>
      </Card>

      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div className="grid gap-1">
              <CardTitle>Quem mais vendeu</CardTitle>
              <p className="m-0 text-sm text-muted-foreground">Comissão · {periodo.rotulo}</p>
            </div>
            <Link href="/admin/afiliados" className="text-sm font-medium whitespace-nowrap text-selected hover:underline">
              Ver todos
            </Link>
          </CardHeader>
          <CardContent>
            {topAfiliados.length === 0 ? (
              <EmptyState
                titulo="Nenhuma venda atribuída"
                descricao="Quando uma venda chegar com o código de um afiliado, o ranking aparece aqui."
              />
            ) : (
              <RankingList
                itens={topAfiliados.map((a) => ({
                  nome: rotuloAfiliado(a.nome, a.email) || "Sem cadastro",
                  detalhe: `${a.vendas} venda${a.vendas === 1 ? "" : "s"}`,
                  valor: dinheiro(a.comissao),
                  proporcao: (a.vendas / maiorVendas) * 100,
                }))}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div className="grid gap-1">
              <CardTitle>Últimas vendas</CardTitle>
              <p className="m-0 text-sm text-muted-foreground">{periodo.rotulo}</p>
            </div>
            <Link href={hrefVendas} className="text-sm font-medium whitespace-nowrap text-selected hover:underline">
              Ver todas
            </Link>
          </CardHeader>
          <CardContent>
            {ultimas.length === 0 ? (
              <EmptyState
                titulo="Nenhuma venda neste período"
                descricao="As compras do intervalo escolhido aparecem aqui."
              />
            ) : (
              <ul className="m-0 grid list-none p-0">
                {ultimas.map((v) => (
                  <li
                    key={v.pedido}
                    className="flex items-center justify-between gap-3 border-b border-border py-2.5 last:border-0"
                  >
                    <CelulaIdentidade principal={v.nome || v.email || v.pedido} secundaria={v.produto || v.email} />
                    <div className="grid shrink-0 justify-items-end gap-1">
                      <span className="text-sm font-medium tabular-nums">{dinheiro(Number(v.valor || 0))}</span>
                      <StatusBadge estado={statusTom(v.status)}>
                        {ROTULO_STATUS[v.status] || v.status}
                      </StatusBadge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent>
            <ListaRecorte titulo="Produtos que mais faturaram" fatias={produtos} />
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <ListaRecorte titulo="Origem das vendas" fatias={origens} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function statusTom(status: string) {
  if (status === "approved" || status === "paid" || status === "completed") return "ok" as const;
  if (status === "chargeback" || status === "cancelled" || status === "canceled") return "erro" as const;
  if (status === "refunded" || status === "pending" || status === "waiting_payment") return "aviso" as const;
  return "neutro" as const;
}
