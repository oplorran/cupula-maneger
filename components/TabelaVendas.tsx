"use client";

import { useEffect, useMemo, useState } from "react";

import {
  Alert,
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
  type OpcaoFiltro,
} from "@/components/ui";
import { quandoEmSaoPaulo } from "@/lib/filtro-vendas";

export interface Venda {
  pedido: string;
  codigo?: string | null;
  email: string | null;
  nome: string | null;
  produto: string | null;
  product_code?: string | null;
  valor: string;
  comissao: string;
  moeda: string;
  status: string;
  evento?: string | null;
  funil: string | null;
  idioma?: string | null;
  criado_em: string;
  afiliado_nome?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  utm_content?: string | null;
  utm_term?: string | null;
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

function textoUtm(v: Venda): string {
  const partes = [v.utm_source, v.utm_campaign, v.utm_content].map((x) => String(x || "").trim()).filter(Boolean);
  return partes.length ? partes.join(" · ") : "sem UTM";
}

function tituloUtm(v: Venda): string {
  const linhas = [
    ["utm_source", v.utm_source],
    ["utm_medium", v.utm_medium],
    ["utm_campaign", v.utm_campaign],
    ["utm_content", v.utm_content],
    ["utm_term", v.utm_term],
  ]
    .filter(([, valor]) => String(valor || "").trim())
    .map(([chave, valor]) => `${chave}: ${valor}`);
  return linhas.length ? linhas.join("\n") : "UTM não chegou neste pedido.";
}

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
 * A consulta inicial traz um teto. Data, produto, status, funil e busca
 * reconsultam o histórico no servidor, senão o LIMIT esconderia venda antiga.
 */
export function TabelaVendas({
  vendas,
  porPedido,
  funisCadastrados = [],
  produtos = [],
  modo = "admin",
  de,
  ate,
}: {
  vendas: Venda[];
  porPedido?: Map<string, EventoCapi[]>;
  funisCadastrados?: string[];
  produtos?: OpcaoFiltro[];
  modo?: "admin" | "afiliado";
  de: string;
  ate: string;
}) {
  const afiliado = modo === "afiliado";
  const rota = afiliado ? "/api/afiliado/vendas" : "/api/admin/vendas";
  const eventosIniciais = porPedido || new Map<string, EventoCapi[]>();

  const [busca, setBusca] = useState("");
  const [status, setStatus] = useState("todos");
  const [funil, setFunil] = useState("todos");
  const [produto, setProduto] = useState("todos");
  const [linhas, setLinhas] = useState(vendas);
  const [eventosPorPedido, setEventosPorPedido] = useState(eventosIniciais);
  const [aviso, setAviso] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [tetoAtingido, setTetoAtingido] = useState(false);

  const temFiltro =
    busca !== "" ||
    status !== "todos" ||
    (!afiliado && funil !== "todos") ||
    produto !== "todos";

  useEffect(() => {
    if (!temFiltro) return;

    const termo = busca.trim();
    const espera = termo ? 250 : 0;
    const ac = new AbortController();
    const t = window.setTimeout(async () => {
      setCarregando(true);
      setAviso("");
      const u = new URL(rota, window.location.origin);
      if (termo) u.searchParams.set("q", termo);
      if (status !== "todos") u.searchParams.set("status", status);
      if (!afiliado && funil !== "todos") u.searchParams.set("funil", funil);
      if (produto !== "todos") u.searchParams.set("produto", produto);
      u.searchParams.set("de", de);
      u.searchParams.set("ate", ate);
      try {
        const r = await fetch(u, { signal: ac.signal });
        const d = await r.json().catch(() => null);
        if (ac.signal.aborted) return;
        if (!d?.ok || !Array.isArray(d.vendas)) {
          setAviso("Não foi possível aplicar os filtros. A lista abaixo ainda é a anterior.");
          setCarregando(false);
          return;
        }
        setLinhas(d.vendas);
        setTetoAtingido(d.vendas.length >= 500);
        setCarregando(false);
        if (!afiliado) {
          const mapa = new Map<string, EventoCapi[]>();
          for (const e of (d.eventos || []) as EventoCapi[]) {
            const lista = mapa.get(String(e.pedido)) || [];
            lista.push(e);
            mapa.set(String(e.pedido), lista);
          }
          setEventosPorPedido(mapa);
        }
      } catch {
        if (ac.signal.aborted) return;
        setAviso("Não foi possível aplicar os filtros. A lista abaixo ainda é a anterior.");
        setCarregando(false);
      }
    }, espera);
    return () => {
      window.clearTimeout(t);
      ac.abort();
    };
  }, [busca, status, funil, produto, de, ate, afiliado, rota, temFiltro]);

  const funis = useMemo(
    () => Array.from(new Set(funisCadastrados.filter(Boolean))).sort(),
    [funisCadastrados],
  );
  const filtradas = temFiltro ? linhas : vendas;
  const eventosVisiveis = temFiltro ? eventosPorPedido : eventosIniciais;
  const statuses = useMemo(
    () => Array.from(new Set([...Object.keys(ROTULO_STATUS), ...filtradas.map((v) => v.status)])).sort(),
    [filtradas],
  );

  const chavePagina = `${busca}|${status}|${funil}|${produto}|${de}|${ate}|${filtradas.length}`;
  const { pagina, aoMudar, fatia, total, porPagina } = usePaginacao(filtradas, 20, chavePagina);
  const tetoVisivel = temFiltro ? tetoAtingido : vendas.length >= 500;
  const carregandoVisivel = temFiltro && carregando;

  function limpar() {
    setBusca("");
    setStatus("todos");
    setFunil("todos");
    setProduto("todos");
    setAviso("");
  }

  const colunas = afiliado ? 6 : 8;

  return (
    <Card className="overflow-hidden">
      <BarraFiltros>
        <CampoBusca
          id="filtro-venda"
          rotulo="Buscar"
          valor={busca}
          aoMudar={setBusca}
          placeholder="Pedido, e-mail, produto…"
        />
        <CampoSelect
          id="filtro-produto"
          rotulo="Produto"
          valor={produto}
          aoMudar={setProduto}
          className="sm:w-56"
          opcoes={[{ valor: "todos", rotulo: "Todos" }, ...produtos]}
        />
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
        {afiliado ? null : (
          <CampoSelect
            id="filtro-funil"
            rotulo="Funil"
            valor={funil}
            aoMudar={setFunil}
            opcoes={[{ valor: "todos", rotulo: "Todos" }, ...funis.map((f) => ({ valor: f, rotulo: f }))]}
          />
        )}
        <LimparFiltros aoLimpar={limpar} visivel={temFiltro} />
      </BarraFiltros>

      {aviso ? (
        <div className="px-4 pb-4">
          <Alert tom="erro" papel="alert">
            {aviso}
          </Alert>
        </div>
      ) : null}
      {carregandoVisivel ? (
        <p className="m-0 px-4 pb-3 text-sm text-muted-foreground" role="status">
          Aplicando filtros…
        </p>
      ) : null}
      {tetoVisivel && !carregandoVisivel ? (
        <p className="m-0 px-4 pb-3 text-sm text-muted-foreground">
          Este filtro passou de 500 vendas. A lista mostra as 500 mais recentes.
        </p>
      ) : null}

      <div className="border-y border-border" aria-busy={carregandoVisivel || undefined}>
        <TableWrap>
          <Table>
            <THead>
              <Tr>
                <Th>Cliente</Th>
                <Th>Produto</Th>
                <Th>Valor</Th>
                <Th>Comissão</Th>
                {afiliado ? null : <Th>Afiliado</Th>}
                <Th>Status</Th>
                {afiliado ? null : <Th>CAPI</Th>}
                <Th>Quando</Th>
              </Tr>
            </THead>
            <TBody>
              {filtradas.length === 0 ? (
                <TdVazio colunas={colunas}>
                  {vendas.length === 0 && !temFiltro
                    ? afiliado
                      ? "Nenhuma venda atribuída aos seus códigos ainda."
                      : "Nenhuma venda ainda. As compras aparecem aqui quando o webhook da Perfect Pay entregar o primeiro pedido."
                    : "Nenhuma venda corresponde aos filtros aplicados."}
                </TdVazio>
              ) : (
                fatia.map((v) => {
                  const evs = eventosVisiveis.get(v.pedido) || [];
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
                          <span className="max-w-[22rem] truncate text-xs text-muted-foreground" title={tituloUtm(v)}>
                            {textoUtm(v)}
                          </span>
                        </div>
                      </Td>
                      <Td className="font-medium tabular-nums whitespace-nowrap">{dinheiro(Number(v.valor || 0), v.moeda)}</Td>
                      <Td className="tabular-nums whitespace-nowrap">{dinheiro(Number(v.comissao || 0), v.moeda)}</Td>
                      {afiliado ? null : (
                        <Td>
                          {v.afiliado_nome ? (
                            <span className="text-sm">{v.afiliado_nome}</span>
                          ) : v.codigo ? (
                            <span className="text-sm text-muted-foreground">sem cadastro</span>
                          ) : (
                            <span className="text-sm text-muted-foreground">direto</span>
                          )}
                        </Td>
                      )}
                      <Td>
                        <StatusBadge estado={tomDoStatus(v.status)}>{ROTULO_STATUS[v.status] || v.status}</StatusBadge>
                      </Td>
                      {afiliado ? null : (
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
                      )}
                      <Td className="text-sm whitespace-nowrap text-muted-foreground">
                        {quandoEmSaoPaulo(String(v.criado_em))}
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
