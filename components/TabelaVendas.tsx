"use client";

import { useEffect, useMemo, useState } from "react";

import {
  BarraFiltros,
  CampoBusca,
  CampoSelect,
  Card,
  CelulaIdentidade,
  LimparFiltros,
  Mono,
  Paginacao,
  StatusBadge,
  Table,
  TableWrap,
  TBody,
  Td,
  TdVazio,
  Th,
  THead,
  Tr,
  usePaginacao,
} from "@/components/ui";

export interface Venda {
  pedido: string;
  codigo: string | null;
  email: string | null;
  nome: string | null;
  produto: string | null;
  valor: string;
  comissao: string;
  moeda: string;
  status: string;
  evento: string | null;
  funil: string | null;
  idioma: string | null;
  criado_em: string;
}

export type EventoCapi = {
  pedido: string;
  event_name: string;
  pixel_id: string | null;
  fb_success: boolean;
  erro: string | null;
  criado_em: string;
};

/**
 * status do gateway → estado visual do selo.
 *
 * `erro` é reservado a perda efetiva (cancelado, chargeback). Devolução é
 * `aviso`: o dinheiro entrou e saiu, não é falha de sistema. Status que o
 * gateway mandar e não estiver aqui cai em `neutro`, nunca em `erro`.
 */
function tomDoStatus(status: string) {
  if (status === "approved" || status === "paid" || status === "completed") return "ok" as const;
  if (status === "chargeback" || status === "cancelled" || status === "canceled") return "erro" as const;
  if (status === "refunded" || status === "pending" || status === "waiting_payment") return "aviso" as const;
  return "neutro" as const;
}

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
};

function dinheiro(valor: number, moeda: string): string {
  try {
    return valor.toLocaleString("pt-BR", { style: "currency", currency: moeda || "BRL" });
  } catch {
    return `R$ ${valor.toFixed(2)}`;
  }
}

/**
 * Tabela de vendas com filtro e paginação de cliente.
 *
 * A consulta já traz um teto (LIMIT) e a página vem inteira; filtrar e paginar
 * aqui evita uma ida ao banco por tecla e por clique. Os eventos CAPI — que já
 * vêm agrupados por pedido — acompanham a linha.
 */
export function TabelaVendas({
  vendas,
  porPedido,
  funisCadastrados = [],
}: {
  vendas: Venda[];
  porPedido: Map<string, EventoCapi[]>;
  funisCadastrados?: string[];
}) {
  const [busca, setBusca] = useState("");
  const [status, setStatus] = useState("todos");
  const [funil, setFunil] = useState("todos");
  const [linhas, setLinhas] = useState(vendas);
  const [eventosPorPedido, setEventosPorPedido] = useState(porPedido);

  useEffect(() => {
    setLinhas(vendas);
    setEventosPorPedido(porPedido);
  }, [vendas, porPedido]);

  useEffect(() => {
    const termo = busca.trim();
    if (!termo && status === "todos" && funil === "todos") {
      setLinhas(vendas);
      setEventosPorPedido(porPedido);
      return;
    }
    const t = window.setTimeout(async () => {
      const u = new URL("/api/admin/vendas", window.location.origin);
      if (termo) u.searchParams.set("q", termo);
      if (status !== "todos") u.searchParams.set("status", status);
      if (funil !== "todos") u.searchParams.set("funil", funil);
      const r = await fetch(u);
      const d = await r.json().catch(() => null);
      if (!d?.ok || !Array.isArray(d.vendas)) return;
      setLinhas(d.vendas);
      const mapa = new Map<string, EventoCapi[]>();
      for (const e of (d.eventos || []) as EventoCapi[]) {
        const lista = mapa.get(String(e.pedido)) || [];
        lista.push(e);
        mapa.set(String(e.pedido), lista);
      }
      setEventosPorPedido(mapa);
    }, 250);
    return () => window.clearTimeout(t);
  }, [busca, status, funil, vendas, porPedido]);

  const funis = useMemo(
    () => Array.from(new Set(funisCadastrados.filter(Boolean))).sort(),
    [funisCadastrados],
  );
  const statuses = useMemo(
    () => Array.from(new Set([...Object.keys(ROTULO_STATUS), ...linhas.map((v) => v.status)])).sort(),
    [linhas],
  );

  const filtradas = linhas;

  const { pagina, aoMudar, fatia, total, porPagina } = usePaginacao(filtradas);
  const temFiltro = busca !== "" || status !== "todos" || funil !== "todos";

  function limpar() {
    setBusca("");
    setStatus("todos");
    setFunil("todos");
  }

  return (
    <Card className="overflow-hidden">
      <BarraFiltros>
        <CampoBusca id="filtro-venda" rotulo="Buscar" valor={busca} aoMudar={setBusca} placeholder="Pedido, e-mail, produto…" />
        <CampoSelect
          id="filtro-status"
          rotulo="Status"
          valor={status}
          aoMudar={setStatus}
          opcoes={[
            { valor: "todos", rotulo: "Todos" },
            ...statuses.map((s) => ({ valor: s, rotulo: ROTULO_STATUS[s] || s })),
          ]}
        />
        <CampoSelect
          id="filtro-funil"
          rotulo="Funil"
          valor={funil}
          aoMudar={setFunil}
          opcoes={[{ valor: "todos", rotulo: "Todos" }, ...funis.map((f) => ({ valor: f, rotulo: f }))]}
        />
        <LimparFiltros aoLimpar={limpar} visivel={temFiltro} />
      </BarraFiltros>

      <div className="border-y border-border">
        <TableWrap>
          <Table>
            <THead>
              <Tr>
                <Th>Cliente</Th>
                <Th>Produto</Th>
                <Th>Valor</Th>
                <Th>Comissão</Th>
                <Th>Afiliado</Th>
                <Th>Status</Th>
                <Th>CAPI</Th>
                <Th>Quando</Th>
              </Tr>
            </THead>
            <TBody>
              {filtradas.length === 0 ? (
                <TdVazio colunas={8}>
                  {vendas.length === 0 && !temFiltro
                    ? "Nenhuma venda ainda. As compras aparecem aqui quando o webhook da Perfect Pay entregar o primeiro pedido."
                    : "Nenhuma venda corresponde aos filtros aplicados."}
                </TdVazio>
              ) : (
                fatia.map((v) => {
                  const evs = eventosPorPedido.get(v.pedido) || [];
                  const falhas = evs.filter((e) => !e.fb_success).length;
                  return (
                    <Tr key={v.pedido}>
                      <Td>
                        <CelulaIdentidade principal={v.nome || v.email || v.pedido} secundaria={v.email} />
                        <div className="mt-1 pl-11">
                          <Mono className="text-muted-foreground">{v.pedido}</Mono>
                        </div>
                      </Td>
                      <Td>
                        <div className="grid gap-0.5">
                          <span>{v.produto || "-"}</span>
                          <span className="text-xs text-muted-foreground">{v.funil || "sem funil"}</span>
                        </div>
                      </Td>
                      <Td className="font-medium tabular-nums whitespace-nowrap">{dinheiro(Number(v.valor || 0), v.moeda)}</Td>
                      <Td className="tabular-nums whitespace-nowrap">{dinheiro(Number(v.comissao || 0), v.moeda)}</Td>
                      <Td>
                        {v.codigo ? (
                          <Mono>{v.codigo}</Mono>
                        ) : (
                          <span className="text-sm text-muted-foreground">direto</span>
                        )}
                      </Td>
                      <Td>
                        <StatusBadge estado={tomDoStatus(v.status)}>{ROTULO_STATUS[v.status] || v.status}</StatusBadge>
                      </Td>
                      <Td>
                        {evs.length === 0 ? (
                          <span className="text-sm text-muted-foreground">—</span>
                        ) : falhas > 0 ? (
                          <StatusBadge estado="erro" detalhe={evs.find((e) => e.erro)?.erro || undefined}>
                            {falhas} falha(s)
                          </StatusBadge>
                        ) : (
                          <StatusBadge estado="ok">{evs.length} enviado(s)</StatusBadge>
                        )}
                      </Td>
                      <Td className="text-sm whitespace-nowrap text-muted-foreground">
                        {String(v.criado_em).replace("T", " ").slice(0, 19)}
                      </Td>
                    </Tr>
                  );
                })
              )}
            </TBody>
          </Table>
        </TableWrap>
      </div>

      {total > 0 ? (
        <Paginacao total={total} pagina={pagina} porPagina={porPagina} aoMudar={aoMudar} substantivo="vendas" />
      ) : null}
    </Card>
  );
}
