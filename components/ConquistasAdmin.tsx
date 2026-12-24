"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import {
  Alert,
  BarraFiltros,
  Button,
  CampoBusca,
  CampoSelect,
  CelulaIdentidade,
  EmptyState,
  FormField,
  Input,
  Paginacao,
  Progress,
  SectionCard,
  Select,
  Sheet,
  StatusBadge,
  Table,
  TableWrap,
  TabPanel,
  Tabs,
  TBody,
  Td,
  TdVazio,
  Th,
  THead,
  Tr,
  usePaginacao,
} from "@/components/ui";
import { dinheiroConquista } from "@/lib/conquistas-calculo";
import type { CatalogoDesafio, CatalogoMarco, LinhaDesafioAdmin } from "@/lib/conquistas";

type FunilOpcao = { id: string; nome: string };

function motivoErro(motivo?: string) {
  if (motivo === "emblema") return "Envie o emblema em PNG, JPEG ou WebP.";
  if (motivo === "emblema_invalido") return "O emblema precisa ser PNG, JPEG ou WebP de até 256 KB.";
  if (motivo === "funil") return "Escolha um funil cadastrado.";
  if (motivo === "dados") return "Confira nome, valor e, no desafio, funil e periodicidade.";
  return "Não foi possível salvar.";
}

export function ConquistasAdmin({
  linhas,
  marcos,
  desafios,
  funis,
}: {
  linhas: LinhaDesafioAdmin[];
  marcos: CatalogoMarco[];
  desafios: CatalogoDesafio[];
  funis: FunilOpcao[];
}) {
  const [aba, setAba] = useState("acompanhar");

  return (
    <Tabs
      rotulo="Conquistas"
      valor={aba}
      onValorChange={setAba}
      itens={[
        { valor: "acompanhar", rotulo: "Desafios por afiliado", contador: linhas.length },
        { valor: "catalogo", rotulo: "Catálogo", contador: marcos.length + desafios.length },
      ]}
    >
      <TabPanel valor="acompanhar">
        <AcompanharDesafios linhas={linhas} />
      </TabPanel>
      <TabPanel valor="catalogo">
        <CatalogoConquistas marcos={marcos} desafios={desafios} funis={funis} />
      </TabPanel>
    </Tabs>
  );
}

function AcompanharDesafios({ linhas }: { linhas: LinhaDesafioAdmin[] }) {
  const [busca, setBusca] = useState("");
  const [funil, setFunil] = useState("");
  const [periodo, setPeriodo] = useState("");
  const [estado, setEstado] = useState("");

  const funis = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const l of linhas) mapa.set(l.funil, l.funilNome);
    return [...mapa.entries()].map(([valor, rotulo]) => ({ valor, rotulo }));
  }, [linhas]);

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return linhas.filter((l) => {
      if (funil && l.funil !== funil) return false;
      if (periodo && l.periodo !== periodo) return false;
      if (estado === "cumprido" && !l.cumprida) return false;
      if (estado === "progresso" && l.cumprida) return false;
      if (!q) return true;
      const nome = `${l.afiliadoNome || ""} ${l.afiliadoEmail} ${l.desafioNome}`.toLowerCase();
      return nome.includes(q);
    });
  }, [linhas, busca, funil, periodo, estado]);

  const pag = usePaginacao(filtradas, 20, `${busca}|${funil}|${periodo}|${estado}`);

  if (!linhas.length) {
    return (
      <EmptyState
        variante="pagina"
        titulo="Nenhum desafio para acompanhar"
        descricao="Cadastre um desafio no catálogo para ver o progresso de cada afiliado."
      />
    );
  }

  return (
    <SectionCard titulo="Desafios por afiliado" descricao="Janela atual de cada desafio, em comissão das vendas pagas." semRecuo>
      <BarraFiltros>
        <CampoBusca id="busca-desafio" rotulo="Buscar" valor={busca} aoMudar={setBusca} placeholder="Afiliado ou desafio" />
        <CampoSelect
          id="filtro-funil"
          rotulo="Funil"
          valor={funil}
          aoMudar={setFunil}
          opcoes={[{ valor: "", rotulo: "Todos" }, ...funis]}
        />
        <CampoSelect
          id="filtro-periodo"
          rotulo="Periodicidade"
          valor={periodo}
          aoMudar={setPeriodo}
          opcoes={[
            { valor: "", rotulo: "Todas" },
            { valor: "semanal", rotulo: "Semanal" },
            { valor: "mensal", rotulo: "Mensal" },
          ]}
        />
        <CampoSelect
          id="filtro-estado"
          rotulo="Estado"
          valor={estado}
          aoMudar={setEstado}
          opcoes={[
            { valor: "", rotulo: "Todos" },
            { valor: "progresso", rotulo: "Em progresso" },
            { valor: "cumprido", rotulo: "Cumprido" },
          ]}
        />
      </BarraFiltros>
      <TableWrap>
        <Table>
          <THead>
            <Tr>
              <Th>Afiliado</Th>
              <Th>Desafio</Th>
              <Th>Funil</Th>
              <Th>Período</Th>
              <Th>Progresso</Th>
              <Th>Estado</Th>
            </Tr>
          </THead>
          <TBody>
            {pag.fatia.length ? (
              pag.fatia.map((l) => (
                <Tr key={`${l.afiliadoId}-${l.desafioId}`}>
                  <Td className="min-w-52">
                    <Link href={`/admin/afiliados/${l.afiliadoId}`} className="no-underline">
                      <CelulaIdentidade
                        principal={l.afiliadoNome || l.afiliadoEmail}
                        secundaria={l.afiliadoAtivo ? l.afiliadoEmail : `${l.afiliadoEmail} · desativado`}
                      />
                    </Link>
                  </Td>
                  <Td>
                    <span className="inline-flex min-w-40 items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={l.emblemaUrl} alt="" width={32} height={32} className="size-8 shrink-0 rounded-sm bg-muted object-contain" />
                      <span className="whitespace-nowrap">{l.desafioNome}</span>
                    </span>
                  </Td>
                  <Td>
                    {l.funilNome}
                    {l.funilLiberado ? null : (
                      <span className="mt-1 block text-xs text-muted-foreground">Funil não liberado</span>
                    )}
                  </Td>
                  <Td>
                    {l.periodoRotulo}
                    <span className="mt-1 block text-xs text-muted-foreground">{l.janelaRotulo}</span>
                  </Td>
                  <Td>
                    <div className="min-w-36">
                      <Progress
                        valor={l.percentual}
                        tom={l.cumprida ? "ok" : "marca"}
                        papel="progressbar"
                        rotulo={`${l.desafioNome}: ${dinheiroConquista(l.atual)} de ${dinheiroConquista(l.valor)}`}
                      />
                      <p className="mt-1 mb-0 text-xs tabular-nums text-muted-foreground">
                        {dinheiroConquista(l.atual)} de {dinheiroConquista(l.valor)}
                      </p>
                    </div>
                  </Td>
                  <Td>
                    <StatusBadge estado={l.cumprida ? "ok" : "neutro"}>{l.cumprida ? "Cumprido" : "Em progresso"}</StatusBadge>
                  </Td>
                </Tr>
              ))
            ) : (
              <TdVazio colunas={6}>Nenhum desafio neste recorte.</TdVazio>
            )}
          </TBody>
        </Table>
      </TableWrap>
      <Paginacao total={pag.total} pagina={pag.pagina} porPagina={pag.porPagina} aoMudar={pag.aoMudar} substantivo="desafios" />
    </SectionCard>
  );
}

function CatalogoConquistas({
  marcos,
  desafios,
  funis,
}: {
  marcos: CatalogoMarco[];
  desafios: CatalogoDesafio[];
  funis: FunilOpcao[];
}) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [aberto, setAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [tipo, setTipo] = useState<"marco" | "desafio">("marco");
  const [editando, setEditando] = useState<CatalogoMarco | CatalogoDesafio | null>(null);

  function abrirNovo(proximo: "marco" | "desafio") {
    setTipo(proximo);
    setEditando(null);
    setErro("");
    setAberto(true);
  }

  function abrirEditar(proximo: "marco" | "desafio", item: CatalogoMarco | CatalogoDesafio) {
    setTipo(proximo);
    setEditando(item);
    setErro("");
    setAberto(true);
  }

  async function enviar(form: HTMLFormElement) {
    setErro("");
    setMsg("");
    setEnviando(true);
    try {
      const dados = new FormData(form);
      dados.set("tipo", tipo);
      dados.set("acao", "salvar");
      if (editando) dados.set("id", String(editando.id));
      const r = await fetch("/api/admin/conquistas", { method: "POST", body: dados });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.ok === false) {
        setErro(motivoErro(d.motivo));
        return;
      }
      setAberto(false);
      setEditando(null);
      setMsg(tipo === "marco" ? "Marco salvo." : "Desafio salvo.");
      router.refresh();
    } catch {
      setErro("Sem conexão com o servidor.");
    } finally {
      setEnviando(false);
    }
  }

  async function desativar(proximo: "marco" | "desafio", id: number, nome: string) {
    const rotulo = proximo === "marco" ? "marco" : "desafio";
    if (!confirm(`Desativar o ${rotulo} ${nome}? Ele some do painel dos afiliados.`)) return;
    setErro("");
    setMsg("");
    try {
      const dados = new FormData();
      dados.set("acao", "desativar");
      dados.set("tipo", proximo);
      dados.set("id", String(id));
      const r = await fetch("/api/admin/conquistas", { method: "POST", body: dados });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.ok === false) {
        setErro("Não foi possível desativar.");
        return;
      }
      setMsg(proximo === "marco" ? "Marco desativado." : "Desafio desativado.");
      router.refresh();
    } catch {
      setErro("Sem conexão com o servidor.");
    }
  }

  const desafioEditando = editando && "funil" in editando ? editando : null;

  return (
    <div className="grid gap-4">
      {erro ? <Alert tom="erro" papel="alert">{erro}</Alert> : null}
      {msg ? <Alert tom="ok" papel="status">{msg}</Alert> : null}

      <SectionCard
        titulo="Marcos"
        descricao="Comissão acumulada, sem funil e sem prazo."
        acao={<Button variante="primary" onClick={() => abrirNovo("marco")}>Novo marco</Button>}
        semRecuo
      >
        <TabelaCatalogo
          vazio="Nenhum marco cadastrado."
          linhas={marcos.map((m) => ({
            id: m.id,
            nome: m.nome,
            valor: m.valor,
            extra: "Vitalício",
            ativo: m.ativo,
            emblemaUrl: `/api/conquistas/emblema/marco/${m.id}`,
            aoEditar: () => abrirEditar("marco", m),
            aoDesativar: () => desativar("marco", m.id, m.nome),
          }))}
        />
      </SectionCard>

      <SectionCard
        titulo="Desafios"
        descricao="Comissão do funil na semana ou no mês civil de Brasília."
        acao={<Button variante="primary" onClick={() => abrirNovo("desafio")}>Novo desafio</Button>}
        semRecuo
      >
        <TabelaCatalogo
          vazio="Nenhum desafio cadastrado."
          linhas={desafios.map((d) => ({
            id: d.id,
            nome: d.nome,
            valor: d.valor,
            extra: `${d.funilNome} · ${d.periodo === "semanal" ? "Semanal" : "Mensal"}`,
            ativo: d.ativo,
            emblemaUrl: `/api/conquistas/emblema/desafio/${d.id}`,
            aoEditar: () => abrirEditar("desafio", d),
            aoDesativar: () => desativar("desafio", d.id, d.nome),
          }))}
        />
      </SectionCard>

      <Sheet
        aberto={aberto}
        onAbertoChange={(v) => {
          if (!v) {
            setAberto(false);
            setEditando(null);
          }
        }}
        titulo={editando ? `Editar ${tipo}` : tipo === "marco" ? "Novo marco" : "Novo desafio"}
        descricao="O valor necessário é a comissão das vendas pagas."
        acoes={
          <>
            <Button variante="secondary" onClick={() => setAberto(false)} disabled={enviando}>
              Cancelar
            </Button>
            <Button type="submit" form="form-conquista" variante="primary" carregando={enviando}>
              {enviando ? "Salvando…" : "Salvar"}
            </Button>
          </>
        }
      >
        <form
          id="form-conquista"
          key={`${tipo}-${editando?.id || "novo"}`}
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void enviar(e.currentTarget);
          }}
        >
          {erro ? (
            <Alert tom="erro" papel="alert">
              {erro}
            </Alert>
          ) : null}
          <FormField label="Nome" htmlFor="conquista-nome" obrigatorio className="mb-0">
            <Input name="nome" defaultValue={editando?.nome || ""} />
          </FormField>
          <FormField
            label="Valor necessário (comissão)"
            htmlFor="conquista-valor"
            obrigatorio
            hint="Em reais. Ex.: 5000"
            className="mb-0"
          >
            <Input name="valor" type="number" min="0.01" step="0.01" defaultValue={editando ? String(editando.valor) : ""} />
          </FormField>
          {tipo === "desafio" ? (
            <>
              <FormField label="Funil" htmlFor="conquista-funil" obrigatorio className="mb-0">
                <Select name="funil" defaultValue={desafioEditando?.funil || ""}>
                  <option value="">Selecione</option>
                  {funis.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.nome}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Periodicidade" htmlFor="conquista-periodo" obrigatorio className="mb-0">
                <Select name="periodo" defaultValue={desafioEditando?.periodo || "mensal"}>
                  <option value="semanal">Semanal</option>
                  <option value="mensal">Mensal</option>
                </Select>
              </FormField>
            </>
          ) : null}
          {editando ? (
            <p className="m-0 inline-flex items-center gap-2 text-xs text-muted-foreground">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/conquistas/emblema/${tipo}/${editando.id}`}
                alt=""
                width={32}
                height={32}
                className="size-8 rounded-sm bg-muted object-contain"
              />
              Emblema atual. Envie outro só se quiser trocar.
            </p>
          ) : null}
          <FormField
            label="Emblema"
            htmlFor="conquista-emblema"
            obrigatorio={!editando}
            hint="PNG, JPEG ou WebP, até 256 KB."
            className="mb-0"
          >
            <Input name="emblema" type="file" accept="image/png,image/jpeg,image/webp" />
          </FormField>
          {editando ? (
            <FormField label="Situação" htmlFor="conquista-ativo" className="mb-0">
              <Select name="ativo" defaultValue={editando.ativo ? "1" : "0"}>
                <option value="1">Ativo</option>
                <option value="0">Desativado</option>
              </Select>
            </FormField>
          ) : (
            <input type="hidden" name="ativo" value="1" />
          )}
        </form>
      </Sheet>
    </div>
  );
}

function TabelaCatalogo({
  vazio,
  linhas,
}: {
  vazio: string;
  linhas: Array<{
    id: number;
    nome: string;
    valor: number;
    extra: string;
    ativo: boolean;
    emblemaUrl: string;
    aoEditar: () => void;
    aoDesativar: () => void;
  }>;
}) {
  return (
    <TableWrap>
      <Table>
        <THead>
          <Tr>
            <Th>Conquista</Th>
            <Th>Valor</Th>
            <Th>Recorte</Th>
            <Th>Situação</Th>
            <Th>Ações</Th>
          </Tr>
        </THead>
        <TBody>
          {linhas.length ? (
            linhas.map((l) => (
              <Tr key={l.id}>
                <Td>
                  <span className="inline-flex items-center gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={l.emblemaUrl} alt="" width={32} height={32} className="size-8 rounded-sm bg-muted object-contain" />
                    {l.nome}
                  </span>
                </Td>
                <Td>{dinheiroConquista(l.valor)}</Td>
                <Td>{l.extra}</Td>
                <Td>
                  <StatusBadge estado={l.ativo ? "ok" : "neutro"}>{l.ativo ? "Ativo" : "Desativado"}</StatusBadge>
                </Td>
                <Td>
                  <div className="flex flex-wrap gap-2">
                    <Button tamanho="sm" onClick={l.aoEditar}>
                      Editar
                    </Button>
                    {l.ativo ? (
                      <Button tamanho="sm" variante="destructive" onClick={l.aoDesativar}>
                        Desativar
                      </Button>
                    ) : null}
                  </div>
                </Td>
              </Tr>
            ))
          ) : (
            <TdVazio colunas={5}>{vazio}</TdVazio>
          )}
        </TBody>
      </Table>
    </TableWrap>
  );
}
