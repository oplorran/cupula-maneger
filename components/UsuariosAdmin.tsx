"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import {
  ActionsMenu,
  Alert,
  Badge,
  BarraFiltros,
  Button,
  CampoBusca,
  CampoSelect,
  CelulaIdentidade,
  Dialog,
  EmptyState,
  FormField,
  Input,
  Paginacao,
  SectionCard,
  Sheet,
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
import type { AdminLista } from "@/lib/usuarios-admin";

function motivoErro(motivo?: string) {
  if (motivo === "duplicado") return "Este e-mail já é de um administrador.";
  if (motivo === "email_afiliado") return "Este e-mail já entra como afiliado. Use outro e-mail para o acesso administrativo.";
  if (motivo === "senha") return "A senha precisa ter entre 8 e 200 caracteres.";
  if (motivo === "dados") return "Confira nome e e-mail.";
  if (motivo === "ultimo_admin") return "Este é o último administrador ativo. Cadastre ou reative outro antes.";
  if (motivo === "propria_conta") return "Você não pode desativar a própria conta. Peça a outro administrador.";
  if (motivo === "auth") return "Sua sessão acabou. Entre de novo.";
  return "Não foi possível salvar.";
}

function dataCurta(iso: string) {
  if (!iso) return "—";
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  })
    .format(data)
    .replace(".", "");
}

export function UsuariosAdmin({ admins, operadorId }: { admins: AdminLista[]; operadorId: number }) {
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState("");
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [aberto, setAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [editando, setEditando] = useState<AdminLista | null>(null);
  const [confirmando, setConfirmando] = useState<{ admin: AdminLista; ativo: boolean } | null>(null);

  const ativos = admins.filter((a) => a.ativo).length;

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return admins.filter((a) => {
      if (situacao === "ativo" && !a.ativo) return false;
      if (situacao === "desativado" && a.ativo) return false;
      if (!q) return true;
      return `${a.nome || ""} ${a.email}`.toLowerCase().includes(q);
    });
  }, [admins, busca, situacao]);

  const pag = usePaginacao(filtrados, 20, `${busca}|${situacao}`);

  function abrirNovo() {
    setEditando(null);
    setErro("");
    setAberto(true);
  }

  function abrirEditar(admin: AdminLista) {
    setEditando(admin);
    setErro("");
    setAberto(true);
  }

  function motivoBloqueio(admin: AdminLista): string | null {
    if (!admin.ativo) return null;
    if (admin.id === operadorId) return "Você não pode desativar a própria conta. Peça a outro administrador.";
    if (ativos <= 1) return "Este é o último administrador ativo. Cadastre ou reative outro antes.";
    return null;
  }

  async function enviar(form: HTMLFormElement) {
    setErro("");
    setMsg("");
    setEnviando(true);
    try {
      const dados = new FormData(form);
      const payload: Record<string, unknown> = {
        nome: dados.get("nome"),
        email: dados.get("email"),
        senha: dados.get("senha"),
      };
      if (editando) payload.id = editando.id;
      const r = await fetch("/api/admin/usuarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await r.json().catch(() => ({}));
      if (r.status === 401) {
        setErro(motivoErro("auth"));
        return;
      }
      if (!r.ok || d.ok === false) {
        setErro(motivoErro(d.motivo));
        return;
      }
      const proprio = Boolean(editando && editando.id === operadorId);
      setAberto(false);
      setEditando(null);
      if (d.sessaoEncerrada && proprio) {
        router.push("/admin/login");
        return;
      }
      setMsg(
        editando
          ? d.sessaoEncerrada
            ? "Cadastro atualizado. A pessoa precisará entrar de novo."
            : "Cadastro atualizado."
          : "Administrador cadastrado.",
      );
      router.refresh();
    } catch {
      setErro("Sem conexão com o servidor.");
    } finally {
      setEnviando(false);
    }
  }

  async function confirmarSituacao() {
    if (!confirmando) return;
    setErro("");
    setMsg("");
    setEnviando(true);
    try {
      const r = await fetch("/api/admin/usuarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: confirmando.admin.id, ativo: confirmando.ativo }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.status === 401) {
        setErro(motivoErro("auth"));
        router.push("/admin/login");
        return;
      }
      if (!r.ok || d.ok === false) {
        setErro(motivoErro(d.motivo));
        return;
      }
      setMsg(
        confirmando.ativo
          ? "Administrador reativado."
          : "Administrador desativado. O acesso ao painel foi encerrado.",
      );
      setConfirmando(null);
      router.refresh();
    } catch {
      setErro("Sem conexão com o servidor.");
    } finally {
      setEnviando(false);
    }
  }

  const nomeConfirmacao = confirmando?.admin.nome || confirmando?.admin.email || "";

  return (
    <div className="grid gap-4">
      {erro && !aberto ? (
        <Alert tom="erro" papel="alert">
          {erro}
        </Alert>
      ) : null}
      {msg ? (
        <Alert tom="ok" papel="status">
          {msg}
        </Alert>
      ) : null}

      {!admins.length ? (
        <EmptyState
          variante="pagina"
          titulo="Nenhum administrador cadastrado"
          descricao="Cadastre quem vai entrar em /admin. Sem um administrador ativo, ninguém acessa o painel."
          acao={
            <Button variante="primary" onClick={abrirNovo}>
              Novo administrador
            </Button>
          }
        />
      ) : (
        <SectionCard
          titulo="Acesso ao painel"
          descricao={`${admins.length} cadastrado${admins.length === 1 ? "" : "s"} · ${ativos} ativo${ativos === 1 ? "" : "s"}`}
          acao={
            <Button variante="primary" onClick={abrirNovo}>
              Novo administrador
            </Button>
          }
          semRecuo
        >
          <BarraFiltros>
            <CampoBusca
              id="busca-admin"
              rotulo="Buscar"
              valor={busca}
              aoMudar={setBusca}
              placeholder="Nome ou e-mail"
            />
            <CampoSelect
              id="filtro-situacao-admin"
              rotulo="Situação"
              valor={situacao}
              aoMudar={setSituacao}
              opcoes={[
                { valor: "", rotulo: "Todos" },
                { valor: "ativo", rotulo: "Ativo" },
                { valor: "desativado", rotulo: "Desativado" },
              ]}
            />
          </BarraFiltros>
          <TableWrap>
            <Table>
              <THead>
                <Tr>
                  <Th>Administrador</Th>
                  <Th>Situação</Th>
                  <Th>Criado em</Th>
                  <Th>
                    <span className="sr-only">Ações</span>
                  </Th>
                </Tr>
              </THead>
              <TBody>
                {pag.fatia.length ? (
                  pag.fatia.map((admin) => {
                    const bloqueio = motivoBloqueio(admin);
                    return (
                      <Tr key={admin.id}>
                        <Td>
                          <div className="grid gap-1">
                            <CelulaIdentidade
                              principal={admin.nome || admin.email}
                              secundaria={admin.nome ? admin.email : null}
                            />
                            <div className="flex flex-wrap gap-1 pl-11">
                              {admin.id === operadorId ? <Badge tom="neutro">você</Badge> : null}
                              {admin.tambemAfiliado ? <Badge tom="neutro">também afiliado</Badge> : null}
                            </div>
                          </div>
                        </Td>
                        <Td>
                          <StatusBadge estado={admin.ativo ? "ok" : "neutro"}>
                            {admin.ativo ? "Ativo" : "Desativado"}
                          </StatusBadge>
                        </Td>
                        <Td className="tabular-nums">{dataCurta(admin.criadoEm)}</Td>
                        <Td>
                          <ActionsMenu
                            rotulo={`Ações de ${admin.nome || admin.email}`}
                            itens={[
                              { rotulo: "Editar", onSelect: () => abrirEditar(admin) },
                              admin.ativo
                                ? {
                                    rotulo: bloqueio
                                      ? admin.id === operadorId
                                        ? "Desativar (própria conta)"
                                        : "Desativar (último ativo)"
                                      : "Desativar",
                                    perigo: true,
                                    desativado: Boolean(bloqueio),
                                    onSelect: () => {
                                      if (bloqueio) {
                                        setErro(bloqueio);
                                        return;
                                      }
                                      setConfirmando({ admin, ativo: false });
                                    },
                                  }
                                : {
                                    rotulo: "Reativar",
                                    onSelect: () => setConfirmando({ admin, ativo: true }),
                                  },
                            ]}
                          />
                        </Td>
                      </Tr>
                    );
                  })
                ) : (
                  <TdVazio colunas={4}>Nenhum administrador neste recorte.</TdVazio>
                )}
              </TBody>
            </Table>
          </TableWrap>
          {filtrados.length > 20 ? (
            <Paginacao
              total={pag.total}
              pagina={pag.pagina}
              porPagina={pag.porPagina}
              aoMudar={pag.aoMudar}
              substantivo="administradores"
            />
          ) : null}
        </SectionCard>
      )}

      <Sheet
        aberto={aberto}
        onAbertoChange={(v) => {
          if (!v && !enviando) {
            setAberto(false);
            setEditando(null);
            setErro("");
          }
        }}
        titulo={editando ? "Editar administrador" : "Novo administrador"}
        descricao={
          editando?.id === operadorId
            ? "Nome, e-mail e senha do seu acesso. Se você alterar e-mail ou senha, será preciso entrar de novo."
            : editando?.tambemAfiliado
              ? "Esta conta também entra como afiliado. E-mail e senha valem nos dois painéis, e alterá-los encerra as sessões abertas."
              : editando
                ? "Nome, e-mail e senha. Alterar e-mail ou senha encerra as sessões abertas desta pessoa."
                : "Use um e-mail que ainda não entra como afiliado. Afiliados continuam em Cadastros → Afiliados."
        }
        acoes={
          <>
            <Button variante="secondary" onClick={() => setAberto(false)} disabled={enviando}>
              Cancelar
            </Button>
            <Button type="submit" form="form-admin" variante="primary" carregando={enviando}>
              {enviando ? (editando ? "Salvando…" : "Cadastrando…") : editando ? "Salvar" : "Cadastrar"}
            </Button>
          </>
        }
      >
        <form
          id="form-admin"
          key={editando?.id || "novo"}
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void enviar(e.currentTarget);
          }}
        >
          {erro && aberto ? (
            <Alert tom="erro" papel="alert">
              {erro}
            </Alert>
          ) : null}
          <FormField label="Nome" htmlFor="admin-nome" obrigatorio className="mb-0">
            <Input name="nome" autoComplete="name" defaultValue={editando?.nome || ""} />
          </FormField>
          <FormField label="E-mail de acesso" htmlFor="admin-email" obrigatorio className="mb-0">
            <Input name="email" type="email" autoComplete="off" defaultValue={editando?.email || ""} />
          </FormField>
          <FormField
            label={editando ? "Nova senha" : "Senha do painel"}
            htmlFor="admin-senha"
            obrigatorio={!editando}
            hint={editando ? "Opcional, mínimo 8. Em branco mantém a atual." : "Mínimo 8 caracteres."}
            className="mb-0"
          >
            <Input
              name="senha"
              type="password"
              autoComplete="new-password"
              minLength={editando ? undefined : 8}
              maxLength={200}
            />
          </FormField>
        </form>
      </Sheet>

      <Dialog
        aberto={Boolean(confirmando)}
        onAbertoChange={(v) => {
          if (!v && !enviando) setConfirmando(null);
        }}
        titulo={confirmando?.ativo ? `Reativar ${nomeConfirmacao}?` : `Desativar ${nomeConfirmacao}?`}
        descricao={
          confirmando?.ativo
            ? confirmando.admin.tambemAfiliado
              ? "Esta pessoa volta a entrar no painel administrativo com o e-mail e a senha atuais. Como o login é o mesmo, o acesso de afiliado também volta, se o cadastro em Afiliados estiver ativo."
              : "Esta pessoa volta a entrar no painel administrativo com o e-mail e a senha atuais."
            : confirmando?.admin.tambemAfiliado
              ? "Esta pessoa deixa de entrar no painel administrativo. As sessões abertas dessa conta deixam de valer. Como o login é o mesmo, o acesso de afiliado também para. O cadastro em Afiliados permanece."
              : "Esta pessoa deixa de entrar no painel administrativo. As sessões abertas dela deixam de valer."
        }
        tamanho="sm"
        acoes={
          <>
            <Button variante="secondary" onClick={() => setConfirmando(null)} disabled={enviando}>
              Cancelar
            </Button>
            <Button
              variante={confirmando?.ativo ? "primary" : "destructive"}
              carregando={enviando}
              onClick={() => void confirmarSituacao()}
            >
              {confirmando?.ativo ? "Reativar" : "Desativar"}
            </Button>
          </>
        }
      >
        {erro && confirmando ? (
          <Alert tom="erro" papel="alert">
            {erro}
          </Alert>
        ) : (
          <p className="text-sm text-muted-foreground">Confirme para continuar.</p>
        )}
      </Dialog>
    </div>
  );
}
