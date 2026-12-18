import { BadgeCheck, Banknote, Radio, Users } from "lucide-react";

import { EmptyState, MetricCard, PageHeader, SectionCard, StatusBadge, Table, TableWrap, TBody, Td, Th, THead, Tr, Alert, Mono } from "@/components/ui";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminHome() {
  if (!(await sessaoAdmin())) return null;
  await garantirSchema();
  const [vendas] = await sql<{ total: number; aprovadas: number; receita: string }>(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE status = 'approved')::int AS aprovadas,
            COALESCE(sum(valor) FILTER (WHERE status = 'approved'), 0) AS receita FROM vendas`,
  );
  const [capi] = await sql<{ total: number; falhas: number; ultimas: number }>(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE fb_success = false)::int AS falhas,
            count(*) FILTER (WHERE criado_em > now() - interval '24 hours')::int AS ultimas FROM capi_event_logs`,
  );
  const [dados] = await sql<{ afiliados: number; dominios: number; funis: number; checkouts: number; retentativas: number }>(
    `SELECT (SELECT count(*) FROM afiliados)::int AS afiliados,
            (SELECT count(*) FROM afiliado_dominios)::int AS dominios,
            (SELECT count(*) FROM funis)::int AS funis,
            (SELECT count(*) FROM checkout_links)::int AS checkouts,
            (SELECT count(*) FROM capi_retentativas WHERE resolvido = false)::int AS retentativas`,
  );
  const ultimas = await sql<{ pedido: string; email: string | null; produto: string | null; valor: string; status: string; criado_em: string }>(
    `SELECT pedido, email, produto, valor, status, criado_em FROM vendas ORDER BY criado_em DESC LIMIT 8`,
  );
  const eventos = await sql<{ event_name: string; funnel: string | null; pixel_id: string | null; fb_success: boolean; valor: string | null; criado_em: string }>(
    `SELECT event_name, funnel, pixel_id, fb_success, valor, criado_em FROM capi_event_logs ORDER BY criado_em DESC LIMIT 8`,
  );
  const receitaNum = Number(vendas?.receita || 0);

  return (
    <>
      <PageHeader titulo="Visão geral" descricao="Resumo de vendas, CAPI e cadastros" />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          rotulo="Vendas aprovadas"
          valor={vendas?.aprovadas ?? 0}
          detalhe={`de ${vendas?.total ?? 0} recebidas`}
          icone={<BadgeCheck />}
        />
        <MetricCard
          rotulo="Receita"
          valor={`R$ ${receitaNum.toFixed(2)}`}
          detalhe="somatório aprovado"
          tom="destaque"
          icone={<Banknote />}
        />
        <MetricCard
          rotulo="Eventos CAPI (24h)"
          valor={capi?.ultimas ?? 0}
          detalhe={`${capi?.falhas ?? 0} falhas no total`}
          tom={capi?.falhas ? "alerta" : "padrao"}
          icone={<Radio />}
        />
        <MetricCard
          rotulo="Afiliados / Domínios"
          valor={`${dados?.afiliados ?? 0} / ${dados?.dominios ?? 0}`}
          detalhe={`${dados?.funis ?? 0} funis · ${dados?.checkouts ?? 0} checkouts`}
          icone={<Users />}
        />
      </div>

      {dados?.retentativas ? (
        <Alert tom="aviso" papel="status" className="mb-4">
          {dados.retentativas} evento(s) na fila de retentativa da CAPI. Reprocesse em{" "}
          <code className="font-mono text-xs">/api/cron/capi-retentativas</code>.
        </Alert>
      ) : null}

      <SectionCard titulo="Últimas vendas">
        {ultimas.length === 0 ? (
          <EmptyState titulo="Nenhuma venda recebida" descricao="As compras aprovadas pelo webhook da Perfect Pay aparecem aqui." />
        ) : (
          <TableWrap>
            <Table>
              <THead>
                <Tr>
                  <Th>Pedido</Th>
                  <Th>Email</Th>
                  <Th>Produto</Th>
                  <Th>Valor</Th>
                  <Th>Status</Th>
                  <Th>Quando</Th>
                </Tr>
              </THead>
              <TBody>
                {ultimas.map((v) => (
                  <Tr key={v.pedido}>
                    <Td>
                      <Mono>{v.pedido}</Mono>
                    </Td>
                    <Td>{v.email || "-"}</Td>
                    <Td>{v.produto || "-"}</Td>
                    <Td className="tabular-nums">R$ {Number(v.valor || 0).toFixed(2)}</Td>
                    <Td>
                      <StatusBadge estado={v.status === "approved" ? "ok" : "neutro"}>{v.status}</StatusBadge>
                    </Td>
                    <Td className="whitespace-nowrap">{new Date(v.criado_em).toLocaleString("pt-BR")}</Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>

      <SectionCard titulo="Últimos eventos CAPI">
        {eventos.length === 0 ? (
          <EmptyState titulo="Nenhum evento enviado" descricao="Os disparos para a Meta aparecem aqui assim que houver tráfego no funil." />
        ) : (
          <TableWrap>
            <Table>
              <THead>
                <Tr>
                  <Th>Evento</Th>
                  <Th>Funil</Th>
                  <Th>Pixel</Th>
                  <Th>Resultado</Th>
                  <Th>Valor</Th>
                  <Th>Quando</Th>
                </Tr>
              </THead>
              <TBody>
                {eventos.map((e, i) => (
                  <Tr key={i}>
                    <Td>{e.event_name}</Td>
                    <Td>{e.funnel || "-"}</Td>
                    <Td>
                      <Mono>{e.pixel_id || "-"}</Mono>
                    </Td>
                    <Td>
                      <StatusBadge estado={e.fb_success ? "ok" : "erro"}>{e.fb_success ? "ok" : "falha"}</StatusBadge>
                    </Td>
                    <Td className="tabular-nums">{e.valor ? `R$ ${Number(e.valor).toFixed(2)}` : "-"}</Td>
                    <Td className="whitespace-nowrap">{new Date(e.criado_em).toLocaleString("pt-BR")}</Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </TableWrap>
        )}
      </SectionCard>
    </>
  );
}
