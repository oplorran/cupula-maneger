"use client";

import { useEffect, useState } from "react";

import {
  Alert,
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
import { quandoEmSaoPaulo } from "@/lib/filtro-vendas";

export type ResultadoCapi =
  | "aceito"
  | "falha"
  | "afiliado_sem_pixel"
  | "direto"
  | "pixel_qa"
  | "sem_dados";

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
  pedido: string | null;
  host: string | null;
  event_source_url: string | null;
  criado_em: string;
  afiliado_nome?: string | null;
  resultado?: ResultadoCapi;
}

function resultadoDaLinha(e: EventoCapi2): ResultadoCapi {
  if (e.resultado) return e.resultado;
  return e.fb_success ? "aceito" : "falha";
}

function seloResultado(e: EventoCapi2) {
  const resultado = resultadoDaLinha(e);
  if (resultado === "aceito") {
    return { estado: "ok" as const, texto: `aceito · ${e.fb_events_received ?? 1}`, detalhe: "A Meta recebeu o evento." };
  }
  if (resultado === "falha") {
    return {
      estado: "erro" as const,
      texto: "falha",
      detalhe: "O afiliado tinha pixel, funil e checkout, e a Meta não recebeu.",
    };
  }
  if (resultado === "afiliado_sem_pixel") {
    return {
      estado: "aviso" as const,
      texto: "sem pixel",
      detalhe: "O afiliado ainda não tinha pixel daquele funil ou produto na hora do evento.",
    };
  }
  if (resultado === "pixel_qa") {
    return { estado: "info" as const, texto: "QA", detalhe: "O envio foi ao pixel QA do produtor." };
  }
  if (resultado === "sem_dados") {
    return {
      estado: "aviso" as const,
      texto: "sem dados",
      detalhe: "Faltou dado de funil ou checkout para cobrar o disparo como falha.",
    };
  }
  return { estado: "neutro" as const, texto: "direto", detalhe: "Evento sem afiliado. Não entra como falha de afiliado." };
}

const EVENTOS_FILTRO = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "PageView", rotulo: "PageView" },
  { valor: "ViewContent", rotulo: "ViewContent" },
  { valor: "InitiateCheckout", rotulo: "InitiateCheckout" },
  { valor: "AddToCart", rotulo: "AddToCart" },
  { valor: "Lead", rotulo: "Lead" },
  { valor: "CompleteRegistration", rotulo: "CompleteRegistration" },
  { valor: "Purchase", rotulo: "Purchase" },
];

/**
 * Tabela de eventos CAPI com filtro e paginação de cliente (a consulta já traz
 * o teto). A coluna de erro só ganha destaque quando existe: linha limpa não
 * deve competir visualmente com linha quebrada.
 */
export function TabelaEventos({ eventos }: { eventos: EventoCapi2[] }) {
  const [busca, setBusca] = useState("");
  const [resultado, setResultado] = useState("todos");
  const [evento, setEvento] = useState("todos");
  const [linhas, setLinhas] = useState(eventos);
  const [aviso, setAviso] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [tetoAtingido, setTetoAtingido] = useState(false);

  const temFiltro = busca !== "" || resultado !== "todos" || evento !== "todos";

  useEffect(() => {
    if (!temFiltro) return;

    const termo = busca.trim();
    const espera = termo ? 250 : 0;
    const ac = new AbortController();
    const t = window.setTimeout(async () => {
      setCarregando(true);
      setAviso("");
      const u = new URL("/api/admin/eventos", window.location.origin);
      if (termo) u.searchParams.set("q", termo);
      if (resultado !== "todos") u.searchParams.set("resultado", resultado);
      if (evento !== "todos") u.searchParams.set("event", evento);
      try {
        const r = await fetch(u, { signal: ac.signal });
        const d = await r.json().catch(() => null);
        if (ac.signal.aborted) return;
        if (!d?.ok || !Array.isArray(d.eventos)) {
          setAviso("Não foi possível aplicar os filtros. A lista abaixo ainda é a anterior.");
          setCarregando(false);
          return;
        }
        setLinhas(d.eventos);
        setTetoAtingido(d.eventos.length >= 500);
        setCarregando(false);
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
  }, [busca, resultado, evento, temFiltro]);

  const filtrados = temFiltro ? linhas : eventos;
  const chavePagina = `${busca}|${resultado}|${evento}|${filtrados.length}`;
  const { pagina, aoMudar, fatia, total, porPagina } = usePaginacao(filtrados, 20, chavePagina);
  const carregandoVisivel = temFiltro && carregando;
  const tetoVisivel = temFiltro && tetoAtingido;

  function limpar() {
    setBusca("");
    setResultado("todos");
    setEvento("todos");
    setAviso("");
  }

  return (
    <Card className="overflow-hidden">
      <BarraFiltros>
        <CampoBusca
          id="filtro-evento"
          rotulo="Buscar"
          valor={busca}
          aoMudar={setBusca}
          placeholder="Pedido, domínio, afiliado…"
        />
        <CampoSelect
          id="filtro-nome-evento"
          rotulo="Evento"
          valor={evento}
          aoMudar={setEvento}
          className="sm:w-52"
          opcoes={EVENTOS_FILTRO}
        />
        <CampoSelect
          id="filtro-resultado"
          rotulo="Resultado"
          valor={resultado}
          aoMudar={setResultado}
          className="sm:w-52"
          opcoes={[
            { valor: "todos", rotulo: "Todos" },
            { valor: "ok", rotulo: "Aceitos" },
            { valor: "falha", rotulo: "Falhas" },
            { valor: "afiliado_sem_pixel", rotulo: "Sem pixel" },
            { valor: "direto", rotulo: "Direto" },
            { valor: "pixel_qa", rotulo: "QA" },
            { valor: "sem_dados", rotulo: "Sem dados" },
          ]}
        />
        <LimparFiltros visivel={temFiltro} aoLimpar={limpar} />
      </BarraFiltros>

      {aviso && temFiltro ? (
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
          Este filtro passou de 500 eventos. A lista mostra os 500 mais recentes.
        </p>
      ) : null}

      <div className="border-y border-border" aria-busy={carregandoVisivel || undefined}>
        <TableWrap>
          <Table>
            <THead>
              <Tr>
                <Th>Evento</Th>
                <Th>Resultado</Th>
                <Th>Afiliado</Th>
                <Th>Pedido</Th>
                <Th>Host</Th>
                <Th>Funil</Th>
                <Th>Pixel</Th>
                <Th>Valor</Th>
                <Th>Erro</Th>
                <Th>Quando</Th>
              </Tr>
            </THead>
            <TBody>
              {filtrados.length === 0 ? (
                <TdVazio colunas={10}>
                  {temFiltro
                    ? "Nenhum evento corresponde aos filtros aplicados."
                    : "Nenhum evento registrado ainda. Os envios aparecem aqui depois do primeiro disparo para a Meta."}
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
                      {e.event_source_url ? (
                        <div className="mt-0.5 max-w-[22rem] truncate text-xs text-muted-foreground" title={e.event_source_url}>
                          {e.event_source_url}
                        </div>
                      ) : null}
                    </Td>
                    <Td>
                      {(() => {
                        const selo = seloResultado(e);
                        return (
                          <StatusBadge estado={selo.estado} detalhe={selo.detalhe}>
                            {selo.texto}
                          </StatusBadge>
                        );
                      })()}
                    </Td>
                    <Td>
                      {e.afiliado_nome ? (
                        <span className={e.afiliado_nome === "direto" || e.afiliado_nome === "sem cadastro" ? "text-muted-foreground" : undefined}>
                          {e.afiliado_nome}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </Td>
                    <Td>
                      {e.pedido ? <Mono>{e.pedido}</Mono> : <span className="text-muted-foreground">—</span>}
                    </Td>
                    <Td>
                      {e.host ? <Mono>{e.host}</Mono> : <span className="text-muted-foreground">—</span>}
                    </Td>
                    <Td>{e.funnel || <span className="text-muted-foreground">—</span>}</Td>
                    <Td>
                      <Mono>{e.pixel_id || "—"}</Mono>
                    </Td>
                    <Td className="tabular-nums whitespace-nowrap">
                      {e.valor ? Number(e.valor).toLocaleString("pt-BR", { style: "currency", currency: e.moeda || "BRL" }) : "—"}
                    </Td>
                    <Td className="max-w-[22rem]">
                      {e.erro && resultadoDaLinha(e) === "falha" ? (
                        <span className="block truncate font-mono text-xs text-destructive" title={e.erro}>
                          {e.erro}
                        </span>
                      ) : e.erro ? (
                        <span className="block truncate font-mono text-xs text-muted-foreground" title={e.erro}>
                          {e.erro}
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground">—</span>
                      )}
                    </Td>
                    <Td className="text-sm whitespace-nowrap text-muted-foreground">
                      {quandoEmSaoPaulo(e.criado_em)}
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
