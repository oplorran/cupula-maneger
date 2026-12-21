"use client";

import { useEffect, useMemo, useState } from "react";

import {
  BarraFiltros,
  CampoBusca,
  CampoSelect,
  Card,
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

export interface EventoCapi2 {
  event_name: string;
  event_id: string | null;
  content_name: string | null;
  funnel: string | null;
  funnel_language: string | null;
  audiencia: string | null;
  pixel_id: string | null;
  fb_success: boolean;
  fb_events_received: number | null;
  valor: string | null;
  moeda: string | null;
  email: string | null;
  erro: string | null;
  criado_em: string;
}

/**
 * Tabela de eventos CAPI com filtro e paginação de cliente (a consulta já traz
 * o teto). A coluna de erro só ganha destaque quando existe: linha limpa não
 * deve competir visualmente com linha quebrada.
 */
export function TabelaEventos({ eventos }: { eventos: EventoCapi2[] }) {
  const [busca, setBusca] = useState("");
  const [resultado, setResultado] = useState("todos");
  const [linhas, setLinhas] = useState(eventos);

  useEffect(() => {
    setLinhas(eventos);
  }, [eventos]);

  useEffect(() => {
    const termo = busca.trim();
    if (!termo && resultado === "todos") {
      setLinhas(eventos);
      return;
    }
    const t = window.setTimeout(async () => {
      const u = new URL("/api/admin/eventos", window.location.origin);
      if (termo) u.searchParams.set("q", termo);
      if (resultado !== "todos") u.searchParams.set("resultado", resultado);
      const r = await fetch(u);
      const d = await r.json().catch(() => null);
      if (d?.ok && Array.isArray(d.eventos)) setLinhas(d.eventos);
    }, 250);
    return () => window.clearTimeout(t);
  }, [busca, resultado, eventos]);

  const filtrados = useMemo(() => linhas, [linhas]);

  const { pagina, aoMudar, fatia, total, porPagina } = usePaginacao(filtrados);
  const temFiltro = busca !== "" || resultado !== "todos";

  return (
    <Card className="overflow-hidden">
      <BarraFiltros>
        <CampoBusca
          id="filtro-evento"
          rotulo="Buscar"
          valor={busca}
          aoMudar={setBusca}
          placeholder="Evento, funil, pixel, e-mail…"
        />
        <CampoSelect
          id="filtro-resultado"
          rotulo="Resultado"
          valor={resultado}
          aoMudar={setResultado}
          opcoes={[
            { valor: "todos", rotulo: "Todos" },
            { valor: "ok", rotulo: "Aceitos" },
            { valor: "falha", rotulo: "Falhas" },
          ]}
        />
        <LimparFiltros
          visivel={temFiltro}
          aoLimpar={() => {
            setBusca("");
            setResultado("todos");
          }}
        />
      </BarraFiltros>

      <div className="border-y border-border">
        <TableWrap>
          <Table>
            <THead>
              <Tr>
                <Th>Evento</Th>
                <Th>Resultado</Th>
                <Th>Funil</Th>
                <Th>Pixel</Th>
                <Th>Valor</Th>
                <Th>Erro</Th>
                <Th>Quando</Th>
              </Tr>
            </THead>
            <TBody>
              {filtrados.length === 0 ? (
                <TdVazio colunas={7}>
                  {eventos.length === 0
                    ? "Nenhum evento registrado ainda. Os envios aparecem aqui depois do primeiro disparo para a Meta."
                    : "Nenhum evento corresponde aos filtros aplicados."}
                </TdVazio>
              ) : (
                fatia.map((e, i) => (
                  <Tr key={`${e.event_id ?? e.event_name}-${i}`}>
                    <Td>
                      <div className="grid gap-0.5">
                        <span className="font-medium">{e.event_name}</span>
                        <span className="text-xs text-muted-foreground">
                          {e.content_name || "sem produto"} · {e.funnel_language || "en"}
                        </span>
                      </div>
                      {e.event_id ? (
                        <div className="mt-0.5 text-muted-foreground">
                          <Mono>{e.event_id}</Mono>
                        </div>
                      ) : null}
                    </Td>
                    <Td>
                      {e.fb_success ? (
                        <StatusBadge estado="ok">aceito · {e.fb_events_received ?? 1}</StatusBadge>
                      ) : (
                        <StatusBadge estado="erro">falha</StatusBadge>
                      )}
                    </Td>
                    <Td>{e.funnel || <span className="text-muted-foreground">—</span>}</Td>
                    <Td>
                      <Mono>{e.pixel_id || "-"}</Mono>
                    </Td>
                    <Td className="tabular-nums whitespace-nowrap">
                      {e.valor ? Number(e.valor).toLocaleString("pt-BR", { style: "currency", currency: e.moeda || "BRL" }) : "—"}
                    </Td>
                    <Td className="max-w-[22rem]">
                      {e.erro ? (
                        <span className="block truncate font-mono text-xs text-destructive" title={e.erro}>
                          {e.erro}
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground">—</span>
                      )}
                    </Td>
                    <Td className="text-sm whitespace-nowrap text-muted-foreground">
                      {new Date(e.criado_em).toLocaleString("pt-BR")}
                    </Td>
                  </Tr>
                ))
              )}
            </TBody>
          </Table>
        </TableWrap>
      </div>

      {total > 0 ? (
        <Paginacao total={total} pagina={pagina} porPagina={porPagina} aoMudar={aoMudar} substantivo="eventos" />
      ) : null}
    </Card>
  );
}
