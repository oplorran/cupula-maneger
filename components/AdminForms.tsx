"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ExternalLink, Pencil, Trash2 } from "lucide-react";

import {
  ActionsMenu,
  Alert,
  Button,
  ButtonLink,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CelulaIdentidade,
  FormField,
  Input,
  Mono,
  Select,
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
  type ItemMenu,
} from "@/components/ui";
import { idiomaPadraoPainel, idiomasOrdenados, mesmoIdioma, rotuloIdioma } from "@/lib/idioma-painel";

type Funil = { id: string; nome: string; projeto: string; site_cupula: string | null; base_url: string; ativo: boolean; ordem: number; idiomas: string; produtos?: number };

function Erro({ msg }: { msg: string }) {
  if (!msg) return null;
  return <Alert tom="erro" papel="alert" className="mb-3">{msg}</Alert>;
}

function Msg({ msg }: { msg: string }) {
  if (!msg) return null;
  return <Alert tom="ok" papel="status" className="mb-3">{msg}</Alert>;
}

export function FunisAdmin({ funis }: { funis: Funil[] }) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [editando, setEditando] = useState<Funil | null>(null);
  const [sheetAberto, setSheetAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function chamar(payload: Record<string, unknown>) {
    setErro("");
    setMsg("");
    setEnviando(true);
    try {
      const r = await fetch("/api/admin/funis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.ok === false) {
        setErro(
          d.motivo === "sem_site"
            ? "Informe o site na Cúpula ou a URL base."
            : d.motivo === "site_em_uso"
              ? "Este site da Cúpula já está ligado a outro funil."
              : "Não foi possível salvar. Confira os dados (id sem espaços).",
        );
        return;
      }
      setEditando(null);
      setSheetAberto(false);
      router.refresh();
      setMsg(
        d.orfaos
          ? `Funil removido. Saíram junto: ${d.orfaos.checkouts} checkout(s) e ${d.orfaos.liberacoes} liberação(ões) de afiliado.`
          : "Funil salvo.",
      );
    } catch {
      setErro("Sem conexão com o servidor.");
    } finally {
      setEnviando(false);
    }
  }

  function abrirNovo() {
    setEditando(null);
    setErro("");
    setSheetAberto(true);
  }

  function abrirEditar(f: Funil) {
    setEditando(f);
    setErro("");
    setSheetAberto(true);
  }

  function fecharSheet() {
    setSheetAberto(false);
    setEditando(null);
  }

  return (
    <>
      <Sheet
        aberto={sheetAberto}
        onAbertoChange={(v) => { if (!v) fecharSheet(); }}
        titulo={editando ? `Editar funil: ${editando.nome}` : "Novo funil"}
        descricao="Cadastre o site na Cúpula e aponte o slug aqui. Sem produto, o funil não vende."
        largura="lg"
        acoes={
          <>
            <Button variante="secondary" onClick={fecharSheet} disabled={enviando}>Cancelar</Button>
            <Button type="submit" form="form-funil" carregando={enviando}>
              {enviando ? "Salvando…" : editando ? "Salvar" : "Cadastrar"}
            </Button>
          </>
        }
      >
        <Erro msg={erro} />
        <form
          id="form-funil"
          key={editando?.id || "novo"}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            chamar({
              id: f.get("id"),
              nome: f.get("nome"),
              projeto: f.get("projeto"),
              site_cupula: f.get("site_cupula"),
              base_url: f.get("base_url"),
              idiomas: f.get("idiomas"),
              ativo: f.get("ativo") === "1",
              ordem: Number(f.get("ordem") || 0),
            });
          }}
        >
          <div className="grid gap-4">
            <fieldset className="m-0 rounded-lg border border-border p-4">
              <legend className="px-1 text-xs font-medium tracking-[0.4px] text-muted-foreground uppercase">
                Identidade
              </legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Id (slug)" htmlFor="funil-id" obrigatorio className="mb-0">
                  <Input name="id" defaultValue={editando?.id || ""} placeholder="whatsapp" readOnly={Boolean(editando)} />
                </FormField>
                <FormField label="Nome" htmlFor="funil-nome" obrigatorio className="mb-0">
                  <Input name="nome" defaultValue={editando?.nome || ""} placeholder="WhatsApp Funnel" />
                </FormField>
              </div>
            </fieldset>

            <fieldset className="m-0 rounded-lg border border-border p-4">
              <legend className="px-1 text-xs font-medium tracking-[0.4px] text-muted-foreground uppercase">
                Integração
              </legend>
              <div className="grid gap-3">
                <FormField label="Projeto" htmlFor="funil-projeto" className="mb-0">
                  <Input name="projeto" defaultValue={editando?.projeto || ""} placeholder="whatsapp-funnel" />
                </FormField>
                <FormField label="Site na Cúpula" htmlFor="funil-site" className="mb-0">
                  <Input name="site_cupula" defaultValue={editando?.site_cupula || ""} placeholder="whatsapp" />
                </FormField>
                <FormField label="URL base" htmlFor="funil-url" className="mb-0">
                  <Input name="base_url" defaultValue={editando?.base_url || ""} placeholder="https://whatsapp.cupulaserver.online" />
                </FormField>
              </div>
            </fieldset>

            <fieldset className="m-0 rounded-lg border border-border p-4">
              <legend className="px-1 text-xs font-medium tracking-[0.4px] text-muted-foreground uppercase">
                Publicação
              </legend>
              <div className="grid gap-3 sm:grid-cols-3">
                <FormField label="Idiomas" htmlFor="funil-idiomas" className="mb-0">
                  <Input name="idiomas" defaultValue={editando?.idiomas || "en"} placeholder="en,es,pt" />
                </FormField>
                <FormField label="Ordem" htmlFor="funil-ordem" className="mb-0">
                  <Input name="ordem" type="number" defaultValue={editando?.ordem ?? 0} />
                </FormField>
                <FormField label="Ativo" htmlFor="funil-ativo" className="mb-0">
                  <Select name="ativo" defaultValue={editando ? (editando.ativo ? "1" : "0") : "1"}>
                    <option value="1">Sim</option>
                    <option value="0">Não</option>
                  </Select>
                </FormField>
              </div>
            </fieldset>
          </div>
        </form>
      </Sheet>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3">
          <div className="grid gap-1">
            <CardTitle>Funis cadastrados</CardTitle>
            <CardDescription>{funis.length} no total</CardDescription>
          </div>
          <Button onClick={abrirNovo}>Novo funil</Button>
        </CardHeader>

        {msg ? <CardContent><Msg msg={msg} /></CardContent> : null}

        <TableWrap>
          <Table>
            <THead>
              <Tr>
                <Th>Funil</Th>
                <Th>Destino</Th>
                <Th>Idiomas</Th>
                <Th>Produtos</Th>
                <Th>Situação</Th>
                <Th className="w-9" />
              </Tr>
            </THead>
            <TBody>
              {funis.length === 0 ? (
                <TdVazio colunas={6}>Nenhum funil cadastrado. Clique em "Novo funil" para começar.</TdVazio>
              ) : funis.map((f) => (
                <Tr key={f.id}>
                  <Td>
                    <a href={`/admin/funis/${f.id}`} className="no-underline">
                      <CelulaIdentidade principal={f.nome} secundaria={f.projeto || f.id} />
                    </a>
                  </Td>
                  <Td className="max-w-[16rem]">
                    <div className="grid gap-0.5">
                      <Mono className="block truncate" title={f.base_url || undefined}>
                        {f.base_url || "sem URL"}
                      </Mono>
                      <span className="text-xs text-muted-foreground">{f.site_cupula ? `site ${f.site_cupula}` : "sem site"}</span>
                    </div>
                  </Td>
                  <Td className="text-sm">{f.idiomas || "en"}</Td>
                  <Td>
                    <a href={`/admin/funis/${f.id}`} className="no-underline">
                      {f.produtos ? (
                        <StatusBadge estado="neutro">{f.produtos} produto(s)</StatusBadge>
                      ) : (
                        <StatusBadge estado="aviso">0 · não vende</StatusBadge>
                      )}
                    </a>
                  </Td>
                  <Td>
                    <StatusBadge estado={f.ativo ? "ok" : "neutro"}>{f.ativo ? "ativo" : "desligado"}</StatusBadge>
                  </Td>
                  <Td className="whitespace-nowrap">
                    <div className="flex items-center justify-end gap-2">
                    <ButtonLink href={`/admin/funis/${f.id}`} variante="secondary" tamanho="sm">
                      Abrir
                    </ButtonLink>
                    <ActionsMenu
                      rotulo={`Ações de ${f.nome}`}
                      itens={[
                        { rotulo: "Abrir", onSelect: () => { window.location.href = `/admin/funis/${f.id}`; } },
                        { rotulo: "Ver página", icone: <ExternalLink className="size-4" />, onSelect: () => { window.open(`/funil/${f.id}`, "_blank"); } },
                        { rotulo: "Editar", icone: <Pencil className="size-4" />, onSelect: () => abrirEditar(f) },
                        { rotulo: "Remover", icone: <Trash2 className="size-4" />, perigo: true, onSelect: () => {
                          if (confirm(`Remover o funil ${f.id}? Vão junto os checkouts, códigos, liberações de afiliados e desafios.`)) {
                            chamar({ remover: true, id: f.id });
                          }
                        }},
                      ]}
                    />
                    </div>
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableWrap>
      </Card>
    </>
  );
}

/**
 * Edição do cadastro e do acesso do afiliado.
 *
 * Antes só existia cadastrar e remover: corrigir um nome ou desativar um
 * afiliado exigia apagar e recriar, perdendo domínios e códigos.
 */
export function AfiliadoDados({
  afiliado,
}: {
  afiliado: { id: number; nome: string; email: string; ativo: boolean };
}) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function chamar(payload: Record<string, unknown>, sucesso = "") {
    setErro("");
    setMsg("");
    setEnviando(true);
    try {
      const r = await fetch("/api/admin/afiliados", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: afiliado.id, ...payload }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.ok === false) {
        setErro(
          d.motivo === "duplicado"
            ? "Já existe afiliado com esse e-mail."
            : d.motivo === "email_admin"
              ? "Este e-mail é de um administrador: o afiliado herdaria o acesso do admin."
              : "Não foi possível salvar.",
        );
        return;
      }
      setMsg(sucesso);
      router.refresh();
    } catch {
      setErro("Sem conexão com o servidor.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>Dados do afiliado</CardTitle>
        <CardDescription>Corrigir nome ou e-mail, trocar a senha, desativar o acesso.</CardDescription>
      </CardHeader>
      <CardContent>
        {erro ? <Alert tom="erro" papel="alert" className="mb-3">{erro}</Alert> : null}
        {msg ? <Alert tom="ok" papel="status" className="mb-3">{msg}</Alert> : null}
        <form
          key={`${afiliado.id}-${afiliado.nome}-${afiliado.email}`}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            chamar({ nome: f.get("nome"), email: f.get("email"), senha: f.get("senha") }, "Cadastro atualizado.");
          }}
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Nome" htmlFor="afiliado-nome" className="mb-0">
              <Input name="nome" defaultValue={afiliado.nome} required />
            </FormField>
            <FormField label="E-mail de acesso" htmlFor="afiliado-email" className="mb-0">
              <Input name="email" type="email" defaultValue={afiliado.email} required />
            </FormField>
            <FormField label="Nova senha" htmlFor="afiliado-senha" hint="Opcional, mínimo 8. Em branco mantém a atual." className="mb-0">
              <Input name="senha" type="password" autoComplete="new-password" minLength={8} placeholder="deixe em branco para manter" />
            </FormField>
          </div>
          <div className="mt-4 flex gap-2">
            <Button type="submit" carregando={enviando}>
              {enviando ? "Salvando…" : "Salvar"}
            </Button>
            <Button
              variante="secondary"
              disabled={enviando}
              onClick={() => chamar({ ativo: !afiliado.ativo }, afiliado.ativo ? "Afiliado desativado." : "Afiliado reativado.")}
            >
              {afiliado.ativo ? "Desativar afiliado" : "Reativar afiliado"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

type PaginaFunil = { caminho: string; nome: string; ordem: number; checkouts: number };
type ProdutoFunil = { idioma: string; produto: string; pagina: string; link: string; plataforma: string; parametro: string; product_code?: string };

/**
 * Páginas de venda do funil. O caminho é o mesmo `data-pagina` do HTML.
 * O checkout só entra numa página desta lista.
 */
export function FunilPaginas({ funilId, paginas }: { funilId: string; paginas: PaginaFunil[] }) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [editando, setEditando] = useState<PaginaFunil | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function chamar(payload: Record<string, unknown>) {
    setErro("");
    setMsg("");
    setEnviando(true);
    try {
      const r = await fetch("/api/admin/paginas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ funil: funilId, ...payload }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.ok === false) {
        setErro(
          d.motivo === "caminho"
            ? "Informe o caminho da página, sem o idioma. Ex.: cta.html."
            : d.motivo === "nome"
              ? "Informe o nome da página."
              : d.motivo === "pagina_em_uso"
                ? "Já existe uma página com este caminho neste funil."
                : d.motivo === "pagina_com_checkout"
                  ? "Esta página ainda tem checkout. Remova ou mude os checkouts antes."
                  : "Não foi possível salvar. Confira o nome e o caminho.",
        );
        return false;
      }
      setEditando(null);
      setMsg(payload.remover ? "Página removida." : "Página salva.");
      router.refresh();
      return true;
    } catch {
      setErro("Sem conexão com o servidor.");
      return false;
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>{editando ? `Editar página ${editando.caminho}` : "Páginas do funil"}</CardTitle>
        <CardDescription>
          Cadastre o caminho de cada tela que vende. O checkout escolhe a página nesta lista.
          O idioma não entra no caminho: /en/cta.html e /pt/cta.html são a mesma página.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Erro msg={erro} />
        <Msg msg={msg} />
        <form
          key={editando ? editando.caminho : "nova"}
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            chamar({
              caminho: f.get("caminho"),
              nome: f.get("nome"),
              ordem: f.get("ordem"),
              caminhoAtual: editando?.caminho,
            }).then((ok) => {
              if (ok && !editando) form.reset();
            });
          }}
        >
          <div className="grid gap-4 sm:grid-cols-[1fr_1fr_7rem]">
            <FormField label="Nome" htmlFor="pagina-nome" obrigatorio hint="Nome que aparece na lista e no select do checkout." className="mb-0">
              <Input name="nome" defaultValue={editando?.nome || ""} placeholder="Front CTA" />
            </FormField>
            <FormField label="Caminho" htmlFor="pagina-caminho" obrigatorio hint="Caminho no funil, sem o idioma. Ex.: cta.html, upsell/up1." className="mb-0">
              <Input name="caminho" defaultValue={editando?.caminho || ""} placeholder="cta.html" readOnly={Boolean(editando)} />
            </FormField>
            <FormField label="Ordem" htmlFor="pagina-ordem" hint="Menor número aparece primeiro." className="mb-0">
              <Input name="ordem" type="number" defaultValue={editando ? String(editando.ordem) : "0"} />
            </FormField>
          </div>
          <div className="mt-4 flex gap-2">
            <Button type="submit" carregando={enviando}>
              {enviando ? "Salvando…" : editando ? "Salvar" : "Cadastrar página"}
            </Button>
            {editando && (
              <Button variante="secondary" onClick={() => setEditando(null)} disabled={enviando}>
                Cancelar
              </Button>
            )}
          </div>
        </form>
        <div className="border-t border-border pt-5 pb-2">
          <p className="mb-3 text-sm font-medium">Páginas cadastradas</p>
          <TableWrap>
            <Table>
              <THead>
                <Tr>
                  {["Página", "Checkouts", "Ordem"].map((t) => (
                    <Th key={t}>{t}</Th>
                  ))}
                  <Th className="text-right">Ações</Th>
                </Tr>
              </THead>
              <TBody>
                {paginas.length === 0 ? (
                  <TdVazio colunas={4}>Nenhuma página cadastrada. Cadastre o caminho de cada tela (cta.html, upsell/up1) antes dos checkouts.</TdVazio>
                ) : paginas.map((p) => (
                  <Tr key={p.caminho}>
                    <Td>
                      <CelulaIdentidade principal={p.nome} secundaria={p.caminho} />
                    </Td>
                    <Td>
                      {p.checkouts ? (
                        <StatusBadge estado="neutro">{p.checkouts} checkout(s)</StatusBadge>
                      ) : (
                        <StatusBadge estado="aviso">0 · sem checkout</StatusBadge>
                      )}
                    </Td>
                    <Td className="tabular-nums">{p.ordem}</Td>
                    <Td className="whitespace-nowrap text-right">
                      <div className="flex justify-end gap-2">
                        <Button variante="secondary" tamanho="sm" onClick={() => setEditando(p)}>Editar</Button>
                        <Button
                          variante="destructive"
                          tamanho="sm"
                          disabled={enviando}
                          onClick={() => {
                            if (confirm(`Remover a página ${p.caminho}?`)) {
                              chamar({ remover: true, caminho: p.caminho });
                            }
                          }}
                        >
                          Remover
                        </Button>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </TableWrap>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Produtos do funil: o checkout de cada botão, por idioma e página.
 *
 * `produto` é a chave do botão (`basic`, `completo`, `up1`). `pagina` é o
 * caminho em que esse botão entra (`cta.html`, `upsell/up1`). Uma página pode
 * ter vários checkouts.
 */
export function FunilProdutos({
  funilId,
  idiomas,
  produtos,
  paginas,
}: {
  funilId: string;
  idiomas: string[];
  produtos: ProdutoFunil[];
  paginas: PaginaFunil[];
}) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [editando, setEditando] = useState<ProdutoFunil | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [linkRuim, setLinkRuim] = useState("");
  const idiomasTela = idiomasOrdenados(idiomas.length ? idiomas : ["en"]);
  const [idiomaAtivo, setIdiomaAtivo] = useState(idiomaPadraoPainel(idiomasTela));
  const produtosIdioma = produtos.filter((p) => mesmoIdioma(p.idioma, idiomaAtivo));

  async function chamar(payload: Record<string, unknown>) {
    setErro("");
    setEnviando(true);
    try {
      const r = await fetch("/api/admin/checkouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ funil: funilId, ...payload }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.ok === false) {
        setErro(
          d.motivo === "plataforma"
            ? "Não reconheci a plataforma pelo link. Use o link de checkout da PerfectPay (go.perfectpay.com.br) ou da Paggins."
            : d.motivo === "pagina"
              ? "Escolha a página em que este checkout entra."
              : d.motivo === "pagina_nao_cadastrada"
                ? "Cadastre a página antes de ligar o checkout."
                : "Não foi possível salvar. Confira o idioma, a página e o link do checkout.",
        );
        return false;
      }
      setEditando(null);
      router.refresh();
      return true;
    } catch {
      setErro("Sem conexão com o servidor.");
      return false;
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      {idiomasTela.length > 1 ? (
        <FormField label="Idioma" htmlFor="idioma-produtos-funil" className="mb-4 max-w-xs">
          <Select
            value={idiomaAtivo}
            onChange={(e) => {
              setIdiomaAtivo(e.target.value);
              setEditando(null);
            }}
          >
            {idiomasTela.map((i) => (
              <option key={i} value={i}>
                {rotuloIdioma(i)} ({produtos.filter((p) => mesmoIdioma(p.idioma, i)).length})
              </option>
            ))}
          </Select>
        </FormField>
      ) : null}
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>{editando ? `Editar produto ${rotuloIdioma(editando.idioma)} · ${editando.produto}` : `Novo produto em ${rotuloIdioma(idiomaAtivo)}`}</CardTitle>
        <CardDescription>
          Cadastre cada checkout e indique a página em que ele entra. O front pode ter dois botões; o upsell, um.
          A plataforma sai do link e define o parâmetro do código. Link vazio deixa o slot sem checkout.
        </CardDescription>
      </CardHeader>
      <CardContent>
      <Erro msg={erro} />
      {paginas.length === 0 && (
        <Alert tom="aviso" papel="status" className="mb-3">Cadastre as páginas acima antes de ligar um checkout.</Alert>
      )}
      {produtosIdioma.some((p) => !String(p.link || "").trim()) && (
        <Alert tom="aviso" papel="status" className="mb-3">
          Há checkout vazio neste idioma. O slot continua cadastrado, mas a página não abre pagamento até você colocar o link.
        </Alert>
      )}
      <form
        key={editando ? `${editando.idioma}|${editando.produto}` : `novo-${idiomaAtivo}`}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const f = new FormData(form);
          const ok = await chamar({ idioma: f.get("idioma"), produto: f.get("produto"), pagina: f.get("pagina"), link: f.get("link"), product_code: f.get("product_code") });
          if (ok && !editando) form.reset();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[7rem_1fr_1fr_2fr_1fr]">
          <input type="hidden" name="idioma" value={editando?.idioma || idiomaAtivo || "en"} />
          <FormField label="Idioma" htmlFor="produto-idioma" className="mb-0">
            <Select value={editando?.idioma || idiomaAtivo || "en"} disabled>
              <option value={editando?.idioma || idiomaAtivo || "en"}>{rotuloIdioma(editando?.idioma || idiomaAtivo || "en")}</option>
            </Select>
          </FormField>
          <FormField label="Página" htmlFor="produto-pagina" obrigatorio hint="Escolha uma página já cadastrada neste funil." className="mb-0">
            <Select name="pagina" defaultValue={editando?.pagina || ""} disabled={paginas.length === 0} required>
              <option value="">Selecione a página</option>
              {paginas.map((p) => (
                <option key={p.caminho} value={p.caminho}>{p.nome} · {p.caminho}</option>
              ))}
              {editando?.pagina && !paginas.some((p) => p.caminho === editando.pagina) && (
                <option value={editando.pagina}>{editando.pagina} · não cadastrada</option>
              )}
            </Select>
          </FormField>
          <FormField label="Chave do botão" htmlFor="produto-slot" obrigatorio hint="Nome que o botão usa nesta página." className="mb-0">
            <Input name="produto" defaultValue={editando?.produto || ""} placeholder="basic, completo, up1..." readOnly={Boolean(editando)} />
          </FormField>
          <FormField
            label="Link do checkout"
            htmlFor="produto-link"
            hint="Deixe vazio para marcar o checkout como vazio. A página não vende esse slot até o link voltar."
            erro={linkRuim ? "Plataforma não reconhecida neste link." : undefined}
            className="mb-0"
          >
            <Input
              name="link"
              defaultValue={editando?.link || ""}
              type="text"
              placeholder="https://go.perfectpay.com.br/..."
              // A plataforma é deduzida do link: link fora dos domínios
              // conhecidos grava produto que o gateway não resolve.
              onChange={(e) => {
                setLinkRuim("");
                const v = e.target.value.trim();
                if (!v) return;
                if (!/perfectpay|paggins|centerpag|kiwify|lastlink|ticto/i.test(v)) setLinkRuim(v);
              }}
            />
          </FormField>
          <FormField label="Código do produto" htmlFor="produto-code" hint="product.code da PerfectPay. Liga o slot ao pixel do produto." className="mb-0">
            <Input name="product_code" defaultValue={editando?.product_code || ""} placeholder="PPPBFSK2" />
          </FormField>
        </div>
        <div className="mt-4 flex gap-2">
          <Button type="submit" carregando={enviando} disabled={paginas.length === 0}>
            {enviando ? "Salvando…" : editando ? "Salvar" : "Cadastrar produto"}
          </Button>
          {editando && (
            <Button variante="secondary" onClick={() => setEditando(null)} disabled={enviando}>
              Cancelar
            </Button>
          )}
        </div>
      </form>
      <div className="border-t border-border pt-5 pb-2">
        <p className="mb-3 text-sm font-medium">Links cadastrados — clique em Editar link na linha</p>
        <TableWrap>
          <Table>
            <THead>
              <Tr>
                {["Idioma", "Página", "Chave", "Link", "Código", "Plataforma", "Parâmetro"].map((t) => (
                  <Th key={t}>{t}</Th>
                ))}
                <Th className="text-right">Ações</Th>
              </Tr>
            </THead>
            <TBody>
              {produtosIdioma.length === 0 ? (
                <TdVazio colunas={8}>{paginas.length === 0 ? "Nenhum produto cadastrado. Cadastre as páginas do funil e depois o checkout de cada uma." : `Nenhum produto em ${rotuloIdioma(idiomaAtivo)}. Sem produto o funil não vende neste idioma.`}</TdVazio>
              ) : produtosIdioma.map((p) => (
                <Tr key={`${p.idioma}|${p.produto}`}>
                  <Td>{rotuloIdioma(p.idioma)}</Td>
                  <Td>
                    <Mono>{p.pagina || "-"}</Mono>
                  </Td>
                  <Td className="font-medium">{p.produto}</Td>
                  <Td className="max-w-[24rem] truncate">
                    {String(p.link || "").trim() ? (
                      <Mono title={p.link}>{p.link}</Mono>
                    ) : (
                      <StatusBadge estado="aviso" detalhe="Este slot não tem URL de checkout. A página não abre pagamento.">
                        Checkout vazio
                      </StatusBadge>
                    )}
                  </Td>
                  <Td>
                    <Mono>{p.product_code || "-"}</Mono>
                  </Td>
                  <Td>
                    {String(p.link || "").trim() ? (
                      <StatusBadge estado={p.plataforma === "outro" ? "erro" : "neutro"}>{p.plataforma}</StatusBadge>
                    ) : (
                      <StatusBadge estado="aviso">vazio</StatusBadge>
                    )}
                  </Td>
                  <Td>
                    <Mono>{String(p.link || "").trim() ? p.parametro : "-"}</Mono>
                  </Td>
                  <Td className="whitespace-nowrap text-right">
                    <div className="flex justify-end gap-2">
                      <Button variante="secondary" tamanho="sm" onClick={() => setEditando(p)}>Editar link</Button>
                      <Button
                        variante="destructive"
                        tamanho="sm"
                        disabled={enviando}
                        onClick={() => {
                          // Remover o produto apaga o código do afiliado naquele
                          // slot: o link dele para de atribuir.
                          if (confirm(`Remover o produto ${p.produto} (${rotuloIdioma(p.idioma)})? Os códigos dos afiliados neste produto também saem.`)) {
                            chamar({ remover: true, idioma: p.idioma, produto: p.produto });
                          }
                        }}
                      >
                        Remover
                      </Button>
                    </div>
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableWrap>
      </div>
      </CardContent>
    </Card>
    </>
  );
}

type Afiliado = { id: number; nome: string | null; email: string; ativo: boolean; dominios: number; codigos: number; funis: number };
export function AfiliadosAdmin({ afiliados }: { afiliados: Afiliado[] }) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [sheetAberto, setSheetAberto] = useState(false);
  const [busca, setBusca] = useState("");

  const filtrados = busca
    ? afiliados.filter((a) => {
        const q = busca.toLowerCase();
        return (a.nome || "").toLowerCase().includes(q) || a.email.toLowerCase().includes(q);
      })
    : afiliados;

  async function chamar(payload: Record<string, unknown>) {
    setErro("");
    setEnviando(true);
    try {
      const r = await fetch("/api/admin/afiliados", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.ok === false) {
        setErro(
          d.motivo === "duplicado"
            ? "E-mail já cadastrado."
            : d.motivo === "senha"
              ? "Senha obrigatória, mínimo de 8 caracteres."
              : "Não foi possível salvar o afiliado.",
        );
        return;
      }
      setSheetAberto(false);
      router.refresh();
    } catch {
      setErro("Sem conexão com o servidor.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <Sheet
        aberto={sheetAberto}
        onAbertoChange={setSheetAberto}
        titulo="Novo afiliado"
        descricao="Só nome, e-mail e senha. O código de comissão pertence ao checkout — atribua depois na ficha do afiliado."
        largura="md"
        acoes={
          <>
            <Button variante="secondary" onClick={() => setSheetAberto(false)} disabled={enviando}>Cancelar</Button>
            <Button type="submit" form="form-afiliado" carregando={enviando}>
              {enviando ? "Cadastrando…" : "Cadastrar"}
            </Button>
          </>
        }
      >
        <Erro msg={erro} />
        <form
          id="form-afiliado"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            chamar({
              nome: f.get("nome"),
              email: f.get("email"),
              senha: f.get("senha"),
            });
          }}
        >
          <div className="grid gap-4">
            <FormField label="Nome" htmlFor="novo-afiliado-nome" obrigatorio className="mb-0">
              <Input name="nome" placeholder="Maria Silva" />
            </FormField>
            <FormField label="E-mail de acesso" htmlFor="novo-afiliado-email" obrigatorio className="mb-0">
              <Input name="email" type="email" />
            </FormField>
            <FormField label="Senha do painel" htmlFor="novo-afiliado-senha" obrigatorio hint="Mínimo 8 caracteres. Pode ser trocada depois." className="mb-0">
              <Input name="senha" type="password" minLength={8} autoComplete="new-password" />
            </FormField>
          </div>
        </form>
      </Sheet>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3">
          <div className="grid gap-1">
            <CardTitle>Afiliados</CardTitle>
            <CardDescription>{afiliados.length} cadastrados</CardDescription>
          </div>
          <Button onClick={() => { setErro(""); setSheetAberto(true); }}>Novo afiliado</Button>
        </CardHeader>

        <CardContent>
          <Input
            placeholder="Buscar por nome ou e-mail…"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="max-w-sm"
          />
        </CardContent>

        <TableWrap>
          <Table>
            <THead>
              <Tr>
                <Th>Afiliado</Th>
                <Th>Funis</Th>
                <Th>Códigos</Th>
                <Th>Domínios</Th>
                <Th>Situação</Th>
                <Th className="w-9" />
              </Tr>
            </THead>
            <TBody>
              {filtrados.length === 0 ? (
                <TdVazio colunas={6}>
                  {busca ? "Nenhum afiliado encontrado." : "Nenhum afiliado cadastrado. Clique em \"Novo afiliado\" para começar."}
                </TdVazio>
              ) : filtrados.map((a) => (
                <Tr key={a.id}>
                  <Td>
                    <CelulaIdentidade principal={a.nome || a.email} secundaria={a.email} />
                  </Td>
                  <Td className="tabular-nums">{a.funis}</Td>
                  <Td className="tabular-nums">{a.codigos}</Td>
                  <Td className="tabular-nums">{a.dominios}</Td>
                  <Td>
                    <StatusBadge estado={a.ativo ? "ok" : "neutro"}>{a.ativo ? "ativo" : "desativado"}</StatusBadge>
                  </Td>
                  <Td>
                    <ActionsMenu
                      rotulo={`Ações de ${a.nome || a.email}`}
                      itens={[
                        { rotulo: "Abrir ficha", onSelect: () => { window.location.href = `/admin/afiliados/${a.id}`; } },
                        { rotulo: "Remover", icone: <Trash2 className="size-4" />, perigo: true, desativado: enviando, onSelect: () => {
                          const impacto = [
                            a.dominios ? `${a.dominios} domínio(s)` : null,
                            a.codigos ? `${a.codigos} código(s)` : null,
                            "o acesso ao painel",
                          ].filter(Boolean);
                          if (confirm(`Remover ${a.nome || a.email}? Saem junto: ${impacto.join(", ")}.`)) {
                            chamar({ remover: true, id: a.id });
                          }
                        }},
                      ]}
                    />
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableWrap>
      </Card>
    </>
  );
}

type DominioSistema = {
  id: number; host: string; status: string; cupulaId: string; nameservers: string[]; dns: string;
  pixelId: string; pixelTokenSalvo: boolean; funil: string; paraAfiliados: boolean;
};

export function DominiosSistemaAdmin({ dominios, funis }: { dominios: DominioSistema[]; funis: Funil[] }) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [alvoPixels, setAlvoPixels] = useState<DominioSistema | null>(null);
  const [sheetAberto, setSheetAberto] = useState(false);

  async function chamar(payload: Record<string, unknown>, sucesso = "") {
    setErro("");
    setMsg("");
    const r = await fetch("/api/admin/dominios", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.ok === false) {
      const motivos: Record<string, string> = {
        formato: "Domínio inválido.",
        funil: "Escolha um funil válido.",
        sem_site: "Este funil ainda não tem site molde na Cúpula.",
        em_uso: "Este domínio já está ligado a outro site.",
        cupula: "O domínio não ficou ligado ao funil.",
        pixel: "Pixel deve ter de 10 a 20 dígitos.",
        banco: "Falha no banco.",
      };
      setErro(motivos[String(d.motivo || "")] || "Não foi possível concluir.");
      return false;
    }
    if (sucesso) setMsg(sucesso);
    setAlvoPixels(null);
    setSheetAberto(false);
    router.refresh();
    return true;
  }

  return (
    <>
      {/* Sheet para novo domínio */}
      <Sheet
        aberto={sheetAberto}
        onAbertoChange={setSheetAberto}
        titulo="Registrar domínio"
        descricao="Aponte o domínio do produtor para a Cúpula"
        largura="md"
        acoes={
          <>
            <Button variante="secondary" onClick={() => setSheetAberto(false)}>Cancelar</Button>
            <Button type="submit" form="form-dominio">Registrar</Button>
          </>
        }
      >
        <Erro msg={erro} />
        <form
          id="form-dominio"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            const ok = await chamar({ host: f.get("host"), funil: f.get("funil") }, "Domínio registrado.");
            if (ok) form.reset();
          }}
        >
          <div className="grid gap-4">
            <FormField label="Domínio" htmlFor="dominio-sistema-host" obrigatorio className="mb-0">
              <Input name="host" placeholder="meuproduto.com" />
            </FormField>
            <FormField label="Funil de destino" htmlFor="dominio-sistema-funil" className="mb-0">
              <Select name="funil" defaultValue="">
                <option value="">(site principal da Cúpula)</option>
                {funis.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
              </Select>
            </FormField>
          </div>
        </form>
      </Sheet>

      {/* Sheet para pixel/token */}
      {alvoPixels && (
        <Sheet
          aberto={!!alvoPixels}
          onAbertoChange={(v) => { if (!v) setAlvoPixels(null); }}
          titulo={`Pixel de ${alvoPixels.host}`}
          descricao="Pixel ID e token CAPI deste domínio"
          largura="md"
          acoes={
            <>
              <Button variante="secondary" onClick={() => setAlvoPixels(null)}>Cancelar</Button>
              <Button type="submit" form="form-pixel-dom">Salvar</Button>
            </>
          }
        >
          <form
            id="form-pixel-dom"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              chamar({ host: alvoPixels.host, pixels: true, pixelId: f.get("pixelId"), pixelToken: f.get("pixelToken") }, "Pixels gravados.");
            }}
          >
            <div className="grid gap-4">
              <FormField label="Pixel ID" htmlFor="pixel-sistema-id" className="mb-0">
                <Input name="pixelId" defaultValue={alvoPixels.pixelId} placeholder="123456789012345" />
              </FormField>
              <FormField
                label="Token CAPI"
                htmlFor="pixel-sistema-token"
                hint={alvoPixels.pixelTokenSalvo ? "Token salvo — deixe em branco para manter." : undefined}
                className="mb-0"
              >
                <Input name="pixelToken" type="password" autoComplete="off" placeholder="EAAG..." />
              </FormField>
            </div>
          </form>
        </Sheet>
      )}

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3">
          <div className="grid gap-1">
            <CardTitle>Domínios do sistema</CardTitle>
            <CardDescription>{dominios.length} registrados</CardDescription>
          </div>
          <Button onClick={() => { setErro(""); setSheetAberto(true); }}>Novo domínio</Button>
        </CardHeader>

        {msg ? <CardContent><Msg msg={msg} /></CardContent> : null}

        <TableWrap>
          <Table>
            <THead>
              <Tr>
                <Th>Domínio</Th>
                <Th>Funil</Th>
                <Th>Status</Th>
                <Th>Nameservers</Th>
                <Th>Pixel</Th>
                <Th>Afiliados</Th>
                <Th className="w-9" />
              </Tr>
            </THead>
            <TBody>
              {dominios.length === 0 ? (
                <TdVazio colunas={7}>Nenhum domínio registrado. Clique em "Novo domínio" para começar.</TdVazio>
              ) : dominios.map((d) => (
                <Tr key={d.host}>
                  <Td><Mono>{d.host}</Mono></Td>
                  <Td>{d.funil || <span className="text-muted-foreground">principal</span>}</Td>
                  <Td><StatusBadge estado={d.status === "ativo" ? "ok" : "aviso"}>{d.status}</StatusBadge></Td>
                  <Td className="max-w-[16rem] truncate"><Mono title={d.nameservers.join(", ") || undefined}>{d.nameservers.join(", ") || "-"}</Mono></Td>
                  <Td>
                    <span className="flex items-center gap-1.5">
                      <Mono>{d.pixelId || "-"}</Mono>
                      {d.pixelTokenSalvo ? <StatusBadge estado="ok">token</StatusBadge> : null}
                    </span>
                  </Td>
                  <Td>
                    <StatusBadge estado={d.paraAfiliados ? "ok" : "neutro"}>{d.paraAfiliados ? "sim" : "não"}</StatusBadge>
                  </Td>
                  <Td>
                    <ActionsMenu
                      rotulo={`Ações de ${d.host}`}
                      itens={[
                        { rotulo: "Verificar status", onSelect: () => chamar({ host: d.host, verificar: true }, "Status conferido.") },
                        { rotulo: "Pixel / Token", onSelect: () => setAlvoPixels(d) },
                        { rotulo: d.paraAfiliados ? "Tirar dos afiliados" : "Liberar para afiliados", onSelect: () => chamar({ host: d.host, paraAfiliados: !d.paraAfiliados }) },
                        { rotulo: "Remover", icone: <Trash2 className="size-4" />, perigo: true, onSelect: () => {
                          if (confirm(`Remover ${d.host}?`)) chamar({ host: d.host, remover: true });
                        }},
                      ]}
                    />
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableWrap>
      </Card>
    </>
  );
}

type PixelProdutor = { funil: string; idioma: string; pixelId: string; temToken: boolean; nome: string };

export function PixelsProdutorAdmin({ pixels, funis }: { pixels: PixelProdutor[]; funis: Funil[] }) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [sheetAberto, setSheetAberto] = useState(false);

  async function chamar(payload: Record<string, unknown>) {
    setErro("");
    const r = await fetch("/api/admin/pixel-produtor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.ok === false) {
      setErro(d.motivo === "pixel" ? "Pixel deve ter de 10 a 20 dígitos." : "Não foi possível salvar o pixel.");
      return;
    }
    setSheetAberto(false);
    router.refresh();
  }

  return (
    <>
      <Sheet
        aberto={sheetAberto}
        onAbertoChange={setSheetAberto}
        titulo="Novo pixel do produtor"
        descricao="Fallback por funil e idioma — usado quando o domínio não tem pixel próprio."
        largura="md"
        acoes={
          <>
            <Button variante="secondary" onClick={() => setSheetAberto(false)}>Cancelar</Button>
            <Button type="submit" form="form-pixel-prod">Salvar</Button>
          </>
        }
      >
        <Erro msg={erro} />
        <form
          id="form-pixel-prod"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            chamar({ funil: f.get("funil"), idioma: f.get("idioma"), pixelId: f.get("pixelId"), pixelToken: f.get("pixelToken"), nome: f.get("nome") });
          }}
        >
          <div className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Funil" htmlFor="pixel-produtor-funil" obrigatorio className="mb-0">
                <Select name="funil" defaultValue={funis[0]?.id || ""}>
                  {funis.map((f) => <option key={f.id} value={f.id}>{f.nome || f.id}</option>)}
                </Select>
              </FormField>
              <FormField label="Idioma" htmlFor="pixel-produtor-idioma" obrigatorio className="mb-0">
                <Input name="idioma" defaultValue="en" />
              </FormField>
            </div>
            <FormField label="Pixel ID" htmlFor="pixel-produtor-id" obrigatorio className="mb-0">
              <Input name="pixelId" placeholder="123456789012345" />
            </FormField>
            <FormField label="Token CAPI" htmlFor="pixel-produtor-token" className="mb-0">
              <Input name="pixelToken" type="password" autoComplete="off" placeholder="EAAG..." />
            </FormField>
            <FormField label="Nome" htmlFor="pixel-produtor-nome" className="mb-0">
              <Input name="nome" placeholder="[SPY INGLES]" />
            </FormField>
          </div>
        </form>
      </Sheet>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3">
          <div className="grid gap-1">
            <CardTitle>Pixels do produtor</CardTitle>
            <CardDescription>{pixels.length} configurados</CardDescription>
          </div>
          <Button onClick={() => { setErro(""); setSheetAberto(true); }}>Novo pixel</Button>
        </CardHeader>

        <TableWrap>
          <Table>
            <THead>
              <Tr>
                <Th>Funil</Th>
                <Th>Idioma</Th>
                <Th>Pixel</Th>
                <Th>Token</Th>
                <Th>Nome</Th>
                <Th className="w-9" />
              </Tr>
            </THead>
            <TBody>
              {pixels.length === 0 ? (
                <TdVazio colunas={6}>Nenhum pixel cadastrado. Clique em "Novo pixel" para começar.</TdVazio>
              ) : pixels.map((p) => (
                <Tr key={`${p.funil}|${p.idioma}`}>
                  <Td><Mono>{p.funil}</Mono></Td>
                  <Td>{p.idioma}</Td>
                  <Td><Mono>{p.pixelId}</Mono></Td>
                  <Td>
                    <StatusBadge estado={p.temToken ? "ok" : "aviso"}>{p.temToken ? "salvo" : "sem token"}</StatusBadge>
                  </Td>
                  <Td>{p.nome || "-"}</Td>
                  <Td>
                    <ActionsMenu
                      rotulo={`Ações do pixel ${p.funil}/${p.idioma}`}
                      itens={[
                        { rotulo: "Remover", icone: <Trash2 className="size-4" />, perigo: true, onSelect: () => {
                          if (confirm(`Remover pixel ${p.funil}/${p.idioma}?`)) chamar({ remover: true, funil: p.funil, idioma: p.idioma });
                        }},
                      ]}
                    />
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableWrap>
      </Card>
    </>
  );
}
