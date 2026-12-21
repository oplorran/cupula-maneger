import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  BadgeCheck,
  ChevronDown,
  ChevronUp,
  GitBranch,
  Radio,
  TriangleAlert,
  Users,
} from "lucide-react";

import {
  Alert,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CelulaIdentidade,
  DonutGauge,
  EmptyState,
  MetricCard,
  MiniBarChart,
  PageHeader,
  Progress,
  RankingList,
  SerieSparkline,
  StatusBadge,
} from "@/components/ui";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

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

function variacao(atual: number, anterior: number): number | null {
  if (anterior === 0) return atual === 0 ? null : 100;
  return ((atual - anterior) / anterior) * 100;
}

function formatarDia(iso: string): string {
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");
}

export default async function AdminHome() {
  if (!(await sessaoAdmin())) return null;
  await garantirSchema();


  const [vendas] = await sql<{ total: number; aprovadas: number; receita: string; comissao: string; ticket: string }>(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE status = 'approved')::int AS aprovadas,
            COALESCE(sum(valor) FILTER (WHERE status = 'approved'), 0) AS receita,
            COALESCE(sum(comissao) FILTER (WHERE status = 'approved'), 0) AS comissao,
            COALESCE(avg(valor) FILTER (WHERE status = 'approved'), 0) AS ticket
       FROM vendas`,
  );

  const [janelas] = await sql<{ atual: number; anterior: number; receita_atual: string; receita_anterior: string }>(
    `SELECT count(*) FILTER (WHERE criado_em > now() - interval '7 days')::int AS atual,
            count(*) FILTER (WHERE criado_em <= now() - interval '7 days'
                               AND criado_em > now() - interval '14 days')::int AS anterior,
            COALESCE(sum(valor) FILTER (WHERE criado_em > now() - interval '7 days' AND status = 'approved'), 0) AS receita_atual,
            COALESCE(sum(valor) FILTER (WHERE criado_em <= now() - interval '7 days'
                                          AND criado_em > now() - interval '14 days' AND status = 'approved'), 0) AS receita_anterior
       FROM vendas`,
  );

  const [capi] = await sql<{ total: number; falhas: number; ultimas: number; ok24: number }>(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE fb_success = false)::int AS falhas,
            count(*) FILTER (WHERE criado_em > now() - interval '24 hours')::int AS ultimas,
            count(*) FILTER (WHERE fb_success = true AND criado_em > now() - interval '24 hours')::int AS ok24
       FROM capi_event_logs`,
  );

  const [dados] = await sql<{ afiliados: number; ativos: number; dominios: number; funis: number; retentativas: number; leads: number }>(
    `SELECT (SELECT count(*) FROM afiliados)::int AS afiliados,
            (SELECT count(*) FROM afiliados WHERE ativo = true)::int AS ativos,
            (SELECT count(*) FROM afiliado_dominios)::int AS dominios,
            (SELECT count(*) FROM funis WHERE ativo = true)::int AS funis,
            (SELECT count(*) FROM capi_retentativas WHERE resolvido = false)::int AS retentativas,
            (SELECT count(*) FROM leads WHERE criado_em > now() - interval '7 days')::int AS leads`,
  );

  const serie = await sql<{ dia: string; total: number; receita: string }>(
    `SELECT d::date::text AS dia,
            COALESCE(v.qtd, 0)::int AS total,
            COALESCE(v.rec, 0) AS receita
       FROM generate_series(now()::date - interval '13 days', now()::date, interval '1 day') d
       LEFT JOIN (SELECT criado_em::date AS dia,
                         count(*) AS qtd,
                         sum(valor) FILTER (WHERE status = 'approved') AS rec
                    FROM vendas WHERE criado_em > now() - interval '14 days'
                   GROUP BY 1) v ON v.dia = d::date
      ORDER BY 1`,
  );

  const topAfiliados = await sql<{ codigo: string; nome: string | null; email: string | null; vendas: number; comissao: string }>(
    `SELECT v.codigo, a.nome, a.email, count(*)::int AS vendas, COALESCE(sum(v.comissao), 0) AS comissao
       FROM vendas v
       LEFT JOIN afiliados a ON a.codigo = v.codigo
      WHERE v.status = 'approved' AND v.codigo IS NOT NULL AND v.criado_em > now() - interval '30 days'
      GROUP BY v.codigo, a.nome, a.email
      ORDER BY comissao DESC
      LIMIT 5`,
  );

  const ultimas = await sql<{ pedido: string; email: string | null; nome: string | null; produto: string | null; valor: string; status: string; criado_em: string }>(
    `SELECT pedido, email, nome, produto, valor, status, criado_em FROM vendas ORDER BY criado_em DESC LIMIT 8`,
  );

  const receitaNum = Number(vendas?.receita || 0);
  const comissaoNum = Number(vendas?.comissao || 0);
  const ticketNum = Number(vendas?.ticket || 0);
  const varVendas = variacao(janelas?.atual ?? 0, janelas?.anterior ?? 0);
  const varReceita = variacao(Number(janelas?.receita_atual || 0), Number(janelas?.receita_anterior || 0));
  const totalCapi24 = capi?.ultimas ?? 0;
  const taxaEntrega = totalCapi24 > 0 ? Math.round(((capi?.ok24 ?? 0) / totalCapi24) * 100) : 0;
  const maiorComissao = Math.max(...topAfiliados.map((a) => Number(a.comissao)), 1);

  const dadosGrafico = serie.map((s) => ({
    rotulo: formatarDia(s.dia),
    valor: Number(s.receita || 0),
  }));

  return (
    <>
      <PageHeader titulo="Visão geral" descricao="Vendas, saúde da CAPI e cadastros dos últimos 30 dias" />

      {dados?.retentativas ? (
        <Alert tom="aviso" papel="status" className="mb-4">
          {dados.retentativas} evento(s) na fila de retentativa da CAPI.{" "}
          <Link href="/admin/eventos" className="font-medium underline">
            Ver eventos
          </Link>
        </Alert>
      ) : null}

      {/* ── KPIs ── */}
      <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          rotulo="Vendas aprovadas"
          valor={vendas?.aprovadas ?? 0}
          variacao={varVendas === null ? undefined : `${varVendas > 0 ? "+" : ""}${varVendas.toFixed(0)}%`}
          tendencia={varVendas === null ? "neutro" : varVendas >= 0 ? "alta" : "baixa"}
          detalhe="que na semana anterior"
          icone={<BadgeCheck />}
          indicador={
            <SerieSparkline valores={serie.map((s) => s.total)} className="h-10 w-20 text-primary" />
          }
        />
        <MetricCard
          rotulo="Receita aprovada"
          valor={dinheiro(receitaNum)}
          variacao={varReceita === null ? undefined : `${varReceita > 0 ? "+" : ""}${varReceita.toFixed(0)}%`}
          tendencia={varReceita === null ? "neutro" : varReceita >= 0 ? "alta" : "baixa"}
          detalhe="que na semana anterior"
          tom="destaque"
          icone={<Banknote />}
          indicador={
            <SerieSparkline valores={serie.map((s) => Number(s.receita || 0))} className="h-10 w-20 text-primary" />
          }
        />
        <MetricCard
          rotulo="Eventos CAPI (24h)"
          valor={totalCapi24}
          detalhe={`${capi?.falhas ?? 0} falhas no total`}
          tom={capi?.falhas ? "alerta" : "padrao"}
          icone={<Radio />}
        />
        <MetricCard
          rotulo="Afiliados ativos"
          valor={dados?.ativos ?? 0}
          detalhe={`de ${dados?.afiliados ?? 0} cadastrados · ${dados?.leads ?? 0} leads na semana`}
          icone={<Users />}
        />
      </div>

      {/* ── Receita + CAPI ── */}
      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div className="grid gap-1">
              <CardTitle>Receita aprovada</CardTitle>
              <p className="m-0 text-sm text-muted-foreground">Últimos 14 dias · atualizado a cada venda</p>
            </div>
            <StatusBadge estado={varReceita !== null && varReceita >= 0 ? "ok" : "neutro"}>
              {varReceita === null ? "sem base" : `${varReceita > 0 ? "+" : ""}${varReceita.toFixed(0)}%`}
              {varReceita !== null && varReceita >= 0 ? (
                <ChevronUp aria-hidden className="size-3" />
              ) : varReceita !== null ? (
                <ChevronDown aria-hidden className="size-3" />
              ) : null}
            </StatusBadge>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="grid gap-1">
                <span className="text-2xl font-semibold tabular-nums">{dinheiro(receitaNum)}</span>
                <span className="text-sm text-muted-foreground">
                  ticket médio de {dinheiro(ticketNum)} · {vendas?.aprovadas ?? 0} vendas
                </span>
              </div>
            </div>

            <MiniBarChart
              dados={dadosGrafico}
              cor="var(--chart-1)"
              altura={140}
              descricao={`Receita aprovada por dia nos últimos 14 dias`}
            />

            <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
              <div className="grid gap-1">
                <span className="text-xs text-muted-foreground">Comissão de afiliados</span>
                <span className="text-sm font-medium tabular-nums">{dinheiro(comissaoNum)}</span>
                <Progress valor={receitaNum > 0 ? (comissaoNum / receitaNum) * 100 : 0} />
              </div>
              <div className="grid gap-1">
                <span className="text-xs text-muted-foreground">Receita líquida do produtor</span>
                <span className="text-sm font-medium tabular-nums">{dinheiro(receitaNum - comissaoNum)}</span>
                <Progress
                  valor={receitaNum > 0 ? ((receitaNum - comissaoNum) / receitaNum) * 100 : 0}
                  tom="ok"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* saúde da CAPI — agora com DonutGauge */}
        <Card>
          <CardHeader>
            <CardTitle>Entrega da CAPI</CardTitle>
            <p className="m-0 text-sm text-muted-foreground">Últimas 24 horas</p>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <div className="relative">
              <DonutGauge
                valor={taxaEntrega}
                tom={taxaEntrega >= 90 ? "ok" : taxaEntrega >= 60 ? "aviso" : "erro"}
                legenda={`${capi?.ok24 ?? 0} de ${totalCapi24} aceitos`}
                tamanho={140}
                espessura={12}
              />
            </div>
            <dl className="grid w-full grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
              <div className="grid gap-0.5">
                <dt className="text-xs text-muted-foreground">Falhas totais</dt>
                <dd className="m-0 font-medium tabular-nums">{capi?.falhas ?? 0}</dd>
              </div>
              <div className="grid gap-0.5">
                <dt className="text-xs text-muted-foreground">Na retentativa</dt>
                <dd className="m-0 font-medium tabular-nums">{dados?.retentativas ?? 0}</dd>
              </div>
            </dl>
            <Link
              href="/admin/eventos"
              className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              Ver eventos
              <ArrowRight aria-hidden className="size-3.5" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* ── Equipe: ranking + últimas vendas ── */}
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div className="grid gap-1">
              <CardTitle>Afiliados que mais venderam</CardTitle>
              <p className="m-0 text-sm text-muted-foreground">Comissão dos últimos 30 dias</p>
            </div>
            <Link href="/admin/afiliados" className="text-sm font-medium whitespace-nowrap text-primary hover:underline">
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
                  nome: a.nome || a.email || a.codigo,
                  detalhe: a.email,
                  valor: dinheiro(Number(a.comissao)),
                  proporcao: (Number(a.comissao) / maiorComissao) * 100,
                }))}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div className="grid gap-1">
              <CardTitle>Últimas vendas</CardTitle>
              <p className="m-0 text-sm text-muted-foreground">Chegada pelo webhook da Perfect Pay</p>
            </div>
            <Link href="/admin/vendas" className="text-sm font-medium whitespace-nowrap text-primary hover:underline">
              Ver todas
            </Link>
          </CardHeader>
          <CardContent>
            {ultimas.length === 0 ? (
              <EmptyState
                titulo="Nenhuma venda recebida"
                descricao="As compras aprovadas pelo webhook da Perfect Pay aparecem aqui."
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

      {/* ── Operação ── */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <TriangleAlert aria-hidden className="size-4 text-warning" />
              Pendências de operação
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-1">
            <span className="text-2xl font-semibold tabular-nums">{dados?.retentativas ?? 0}</span>
            <span className="text-sm text-muted-foreground">eventos aguardando reprocessamento</span>
            {(dados?.retentativas ?? 0) > 0 ? (
              <Link href="/admin/eventos" className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                Resolver <ArrowRight aria-hidden className="size-3.5" />
              </Link>
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <GitBranch aria-hidden className="size-4 text-primary" />
              Funis no ar
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-1">
            <span className="text-2xl font-semibold tabular-nums">{dados?.funis ?? 0}</span>
            <span className="text-sm text-muted-foreground">{dados?.dominios ?? 0} domínio(s) de afiliado</span>
            <Link href="/admin/funis" className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              Gerenciar <ArrowRight aria-hidden className="size-3.5" />
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Radio aria-hidden className="size-4 text-info" />
              Leads na semana
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-1">
            <span className="text-2xl font-semibold tabular-nums">{dados?.leads ?? 0}</span>
            <span className="text-sm text-muted-foreground">capturas registradas nos funis</span>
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
