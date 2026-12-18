"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Funil = { id: string; nome: string; projeto: string; site_cupula: string | null; base_url: string; ativo: boolean; ordem: number; idiomas: string; produtos?: number };

function Erro({ msg }: { msg: string }) {
  if (!msg) return null;
  return (
    <div className="mb-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive dark:bg-destructive/20" role="alert">
      {msg}
    </div>
  );
}

function Msg({ msg }: { msg: string }) {
  if (!msg) return null;
  return (
    <div className="mb-3 rounded-lg border border-success/30 bg-success/10 px-4 py-3 text-sm text-success dark:bg-success/20" role="status">
      {msg}
    </div>
  );
}

export function FunisAdmin({ funis }: { funis: Funil[] }) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [editando, setEditando] = useState<Funil | null>(null);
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
            ? "Informe o site na Cúpula ou a URL base: o manager não cria o site, só aponta para ele."
            : "Não foi possível salvar. Confira os dados (id sem espaços).",
        );
        return;
      }
      setEditando(null);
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

  return (
    <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10 mb-4">
      <h2>{editando ? `Editar funil: ${editando.nome}` : "Novo funil"}</h2>
      <p className="text-sm text-muted-foreground m-0 mb-3">
        O funil é o site. Cadastre o site na Cúpula e aponte o slug aqui; depois abra <b>Produtos</b> para cadastrar o
        checkout de cada passo. Sem produto, o funil não vende e o afiliado não tem link.
      </p>
      <Erro msg={erro} />
      <Msg msg={msg} />
      <form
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
        <div className="grid gap-4 sm:grid-cols-2">
          <fieldset className="m-0 rounded-lg border border-border p-4">
            <legend className="px-1 text-xs font-medium tracking-[0.4px] text-muted-foreground uppercase">
              Identidade
            </legend>
            <div className="flex flex-wrap items-end gap-3 [&>label]:flex-1 [&>label]:min-w-[150px] [&>label]:mb-0">
              <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs">Id (slug)
                <input name="id" defaultValue={editando?.id || ""} required placeholder="whatsapp" />
              </label>
              <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs">Nome
                <input name="nome" defaultValue={editando?.nome || ""} required placeholder="WhatsApp Funnel" />
              </label>
            </div>
          </fieldset>

          <fieldset className="m-0 rounded-lg border border-border p-4">
            <legend className="px-1 text-xs font-medium tracking-[0.4px] text-muted-foreground uppercase">
              Integração
            </legend>
            <div className="flex flex-wrap items-end gap-3 [&>label]:flex-1 [&>label]:min-w-[150px] [&>label]:mb-0">
              <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs">Projeto
                <input name="projeto" defaultValue={editando?.projeto || ""} placeholder="whatsapp-funnel" />
              </label>
              <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs">Site na Cúpula
                <input name="site_cupula" defaultValue={editando?.site_cupula || ""} placeholder="whatsapp" />
              </label>
              <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs">URL base
                <input name="base_url" defaultValue={editando?.base_url || ""} placeholder="https://whatsapp.cupulaserver.online" />
              </label>
            </div>
          </fieldset>

          <fieldset className="m-0 rounded-lg border border-border p-4 sm:col-span-2">
            <legend className="px-1 text-xs font-medium tracking-[0.4px] text-muted-foreground uppercase">
              Publicação
            </legend>
            <div className="flex flex-wrap items-end gap-3 [&>label]:flex-1 [&>label]:min-w-[150px] [&>label]:mb-0">
              <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs">Idiomas publicados
                <input name="idiomas" defaultValue={editando?.idiomas || "en"} placeholder="en,es,pt" />
              </label>
              <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs">Ordem
                <input name="ordem" type="number" defaultValue={editando?.ordem ?? 0} />
              </label>
              <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Ativo
                <select name="ativo" defaultValue={editando ? (editando.ativo ? "1" : "0") : "1"}>
                  <option value="1">Sim</option>
                  <option value="0">Não</option>
                </select>
              </label>
            </div>
          </fieldset>
        </div>
        <div className="flex gap-2 mt-3" style={{ marginTop: 14 }}>
          <button className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary text-sm font-medium text-primary-foreground shadow-xs min-h-9 px-2.5 cursor-pointer no-underline" type="submit" disabled={enviando} aria-busy={enviando}>
            {enviando ? "Salvando…" : editando ? "Salvar" : "Cadastrar"}
          </button>
          {editando && (
            <button className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background text-sm font-medium text-foreground shadow-xs min-h-9 px-2.5 cursor-pointer no-underline" type="button" onClick={() => setEditando(null)} disabled={enviando}>
              Cancelar
            </button>
          )}
        </div>
      </form>

      <div className="mt-4 w-full overflow-x-auto">
        <table className="w-full caption-bottom text-sm">
          <thead>
            <tr><th>Id</th><th>Nome</th><th>Projeto</th><th>Site Cúpula</th><th>URL base</th><th>Idiomas</th><th>Produtos</th><th>Ativo</th><th></th></tr>
          </thead>
          <tbody>
            {funis.length === 0 ? (
              <tr><td colSpan={9} className="text-muted-foreground">Nenhum funil cadastrado.</td></tr>
            ) : funis.map((f) => (
              <tr key={f.id}>
                <td className="font-mono text-xs">{f.id}</td>
                <td>{f.nome}</td>
                <td>{f.projeto || "-"}</td>
                <td>{f.site_cupula || "-"}</td>
                <td className="font-mono text-xs break-all">{f.base_url || "-"}</td>
                <td>{f.idiomas || "en"}</td>
                <td>{f.produtos ? <span className="inline-flex h-5 items-center rounded-4xl bg-muted px-2 text-xs font-medium whitespace-nowrap text-muted-foreground">{f.produtos}</span> : <span className="inline-flex h-5 items-center rounded-4xl bg-warning/10 px-2 text-xs font-medium whitespace-nowrap text-warning dark:bg-warning/20">0 · não vende</span>}</td>
                <td>{f.ativo ? <span className="inline-flex h-5 items-center rounded-4xl bg-success/10 px-2 text-xs font-medium whitespace-nowrap text-success dark:bg-success/20">sim</span> : <span className="inline-flex h-5 items-center rounded-4xl bg-destructive/10 px-2 text-xs font-medium whitespace-nowrap text-destructive dark:bg-destructive/20">não</span>}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <Link className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground shadow-xs h-8 px-2.5 cursor-pointer" href={`/admin/funis/${f.id}`}>Produtos</Link>{" "}
                  {/* A página /funil/[id] existe desde a CS-007 e não tinha
                      entrada em lugar nenhum: só o funil sabia o endereço. */}
                  <a className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground shadow-xs h-8 px-2.5 cursor-pointer" href={`/funil/${f.id}`} target="_blank" rel="noreferrer">Página</a>{" "}
                  <button className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground shadow-xs h-8 px-2.5 cursor-pointer" onClick={() => setEditando(f)}>Editar</button>{" "}
                  <button
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-destructive/10 text-xs font-medium text-destructive shadow-xs h-8 px-2.5 cursor-pointer"
                    disabled={enviando}
                    onClick={() => {
                      // O funil leva junto checkouts, liberações e códigos: o
                      // aviso usa o que o SERVIDOR contou (o cliente só tem o
                      // número de produtos, que é outra coisa).
                      const impacto = [
                        `os checkouts cadastrados`,
                        "os códigos e as liberações dos afiliados",
                        "os pixels do produtor",
                      ];
                      if (confirm(`Remover o funil ${f.id}? Vão junto ${impacto.join(", ")}. Domínios de afiliado ficam sem funil até serem reatribuídos.`)) {
                        chamar({ remover: true, id: f.id });
                      }
                    }}
                  >
                    Remover
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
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
    <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10 mb-4">
      <h2>Dados do afiliado</h2>
      {erro && <div className="mb-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive dark:bg-destructive/20" role="alert">{erro}</div>}
      {msg && <div className="mb-3 rounded-lg border border-success/30 bg-success/10 px-4 py-3 text-sm text-success dark:bg-success/20" role="status">{msg}</div>}
      <form
        key={`${afiliado.id}-${afiliado.nome}-${afiliado.email}`}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          chamar({ nome: f.get("nome"), email: f.get("email"), senha: f.get("senha") }, "Cadastro atualizado.");
        }}
      >
        <div className="flex flex-wrap items-end gap-3 [&>label]:flex-1 [&>label]:min-w-[170px] [&>label]:mb-0">
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Nome
            <input name="nome" defaultValue={afiliado.nome} required />
          </label>
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">E-mail de acesso
            <input name="email" type="email" defaultValue={afiliado.email} required />
          </label>
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Nova senha (opcional, mín. 8)
            <input name="senha" type="password" autoComplete="new-password" minLength={8} placeholder="deixe em branco para manter" />
          </label>
        </div>
        <div className="flex gap-2 mt-3">
          <button className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary text-sm font-medium text-primary-foreground shadow-xs min-h-9 px-2.5 cursor-pointer no-underline" type="submit" disabled={enviando} aria-busy={enviando}>
            {enviando ? "Salvando…" : "Salvar"}
          </button>
          <button
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background text-sm font-medium text-foreground shadow-xs min-h-9 px-2.5 cursor-pointer no-underline"
            type="button"
            disabled={enviando}
            onClick={() => chamar({ ativo: !afiliado.ativo }, afiliado.ativo ? "Afiliado desativado." : "Afiliado reativado.")}
          >
            {afiliado.ativo ? "Desativar afiliado" : "Reativar afiliado"}
          </button>
        </div>
      </form>
    </div>
  );
}

type ProdutoFunil = { idioma: string; produto: string; link: string; plataforma: string; parametro: string };

/**
 * Produtos do funil: o checkout de cada passo, por idioma.
 *
 * `slot` é o nome do produto no funil (front, up1...) e é o que o gateway
 * recebe; por isso é campo próprio e não sai da URL.
 */
export function FunilProdutos({
  funilId,
  idiomas,
  produtos,
}: {
  funilId: string;
  idiomas: string[];
  produtos: ProdutoFunil[];
}) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [editando, setEditando] = useState<ProdutoFunil | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [linkRuim, setLinkRuim] = useState("");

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
            : "Não foi possível salvar. Confira o idioma e o link do checkout.",
        );
        return;
      }
      setEditando(null);
      router.refresh();
    } catch {
      setErro("Sem conexão com o servidor.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10 mb-4">
      <h2>{editando ? `Editar produto ${editando.idioma}/${editando.produto}` : "Novo produto"}</h2>
      <p className="text-sm text-muted-foreground m-0 mb-3">
        Um produto por passo (front, up1, up2...). A plataforma sai do link e define o parâmetro do código. Sem produto,
        o passo não vende.
      </p>
      <Erro msg={erro} />
      <form
        key={editando ? `${editando.idioma}|${editando.produto}` : "novo"}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          chamar({ idioma: f.get("idioma"), produto: f.get("produto"), link: f.get("link") });
          if (!editando) e.currentTarget.reset();
        }}
      >
        <div className="flex flex-wrap items-end gap-3 [&>label]:flex-1 [&>label]:min-w-[170px] [&>label]:mb-0">
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Idioma
            <select name="idioma" defaultValue={editando?.idioma || idiomas[0] || "en"}>
              {(idiomas.length ? idiomas : ["en"]).map((i) => <option key={i} value={i}>{i}</option>)}
            </select>
          </label>
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Produto (slot)
            <input name="produto" defaultValue={editando?.produto || ""} required placeholder="front, up1, up2..." readOnly={Boolean(editando)} />
          </label>
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs" style={{ flex: 2 }}>Link do checkout
            <input
              name="link"
              defaultValue={editando?.link || ""}
              required
              type="url"
              placeholder="https://go.perfectpay.com.br/..."
              aria-invalid={Boolean(linkRuim)}
              aria-describedby={linkRuim ? "erro-link-produto" : undefined}
              // A plataforma é deduzida do link: link fora dos domínios
              // conhecidos grava produto que o gateway não resolve.
              onChange={(e) => {
                setLinkRuim("");
                const v = e.target.value.trim();
                if (!v) return;
                if (!/perfectpay|paggins|centerpag|kiwify|lastlink|ticto/i.test(v)) setLinkRuim(v);
              }}
            />
            {linkRuim ? <span className="block mt-1 text-xs font-semibold text-destructive" id="erro-link-produto">Plataforma não reconhecida neste link.</span> : null}
          </label>
        </div>
        <div className="flex gap-2 mt-3">
          <button className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary text-sm font-medium text-primary-foreground shadow-xs min-h-9 px-2.5 cursor-pointer no-underline" type="submit" disabled={enviando} aria-busy={enviando}>
            {enviando ? "Salvando…" : editando ? "Salvar" : "Cadastrar produto"}
          </button>
          {editando && (
            <button className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background text-sm font-medium text-foreground shadow-xs min-h-9 px-2.5 cursor-pointer no-underline" type="button" onClick={() => setEditando(null)} disabled={enviando}>
              Cancelar
            </button>
          )}
        </div>
      </form>

      <div className="mt-4 w-full overflow-x-auto">
        <table className="w-full caption-bottom text-sm">
          <thead>
            <tr><th>Idioma</th><th>Produto</th><th>Link</th><th>Plataforma</th><th>Parâmetro</th><th></th></tr>
          </thead>
          <tbody>
            {produtos.length === 0 ? (
              <tr><td colSpan={6} className="text-muted-foreground">Nenhum produto cadastrado. Sem produto o funil não vende.</td></tr>
            ) : produtos.map((p) => (
              <tr key={`${p.idioma}|${p.produto}`}>
                <td>{p.idioma}</td>
                <td>{p.produto}</td>
                <td className="font-mono text-xs break-all" style={{ maxWidth: 380 }}>{p.link}</td>
                <td>{p.plataforma === "outro" ? <span className="inline-flex h-5 items-center rounded-4xl bg-destructive/10 px-2 text-xs font-medium whitespace-nowrap text-destructive dark:bg-destructive/20">outro</span> : <span className="inline-flex h-5 items-center rounded-4xl bg-muted px-2 text-xs font-medium whitespace-nowrap text-muted-foreground">{p.plataforma}</span>}</td>
                <td className="font-mono text-xs">{p.parametro}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <button className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground shadow-xs h-8 px-2.5 cursor-pointer" onClick={() => setEditando(p)}>Editar</button>{" "}
                  <button
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-destructive/10 text-xs font-medium text-destructive shadow-xs h-8 px-2.5 cursor-pointer"
                    disabled={enviando}
                    onClick={() => {
                      // Remover o produto apaga o código do afiliado naquele
                      // slot: o link dele para de atribuir.
                      if (confirm(`Remover o produto ${p.produto} (${p.idioma})? Os códigos dos afiliados neste produto também saem.`)) {
                        chamar({ remover: true, idioma: p.idioma, produto: p.produto });
                      }
                    }}
                  >
                    Remover
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type Afiliado = { id: number; nome: string | null; email: string; ativo: boolean; dominios: number; codigos: number; funis: number };
export function AfiliadosAdmin({ afiliados }: { afiliados: Afiliado[] }) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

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
      router.refresh();
    } catch {
      setErro("Sem conexão com o servidor.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10 mb-4">
      <h2>Cadastrar afiliado</h2>
      <p className="text-sm text-muted-foreground m-0 mb-3">
        Só nome, e-mail e senha. O código de comissão não é pedido aqui: ele pertence ao checkout, não à pessoa — a
        PerfectPay emite um código por produto. Depois de cadastrar, libere os produtos e informe o código de cada
        checkout na tela do afiliado.
      </p>
      <Erro msg={erro} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          chamar({
            nome: f.get("nome"),
            email: f.get("email"),
            senha: f.get("senha"),
          });
          e.currentTarget.reset();
        }}
      >
        <div className="flex flex-wrap items-end gap-3 [&>label]:flex-1 [&>label]:min-w-[170px] [&>label]:mb-0">
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Nome
            <input name="nome" required placeholder="Maria Silva" />
          </label>
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">E-mail de acesso
            <input name="email" type="email" required />
          </label>
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Senha do painel
            <input name="senha" type="password" required minLength={8} autoComplete="new-password" />
          </label>
        </div>
        <p className="m-0 mb-3 text-xs text-muted-foreground">
          A senha pode ser definida depois, na ficha do afiliado. Aqui ela já entra valendo.
        </p>
        <div className="mt-3">
          <button className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary text-sm font-medium text-primary-foreground shadow-xs min-h-9 px-2.5 cursor-pointer no-underline" type="submit" disabled={enviando} aria-busy={enviando}>
            {enviando ? "Cadastrando…" : "Cadastrar afiliado"}
          </button>
        </div>
      </form>

      <div className="mt-4 w-full overflow-x-auto">
        <table className="w-full caption-bottom text-sm">
          <thead>
            <tr><th>Nome</th><th>E-mail</th><th>Produtos liberados</th><th>Códigos</th><th>Domínios</th><th>Ativo</th><th></th></tr>
          </thead>
          <tbody>
            {afiliados.length === 0 ? (
              <tr><td colSpan={7} className="text-muted-foreground">Nenhum afiliado cadastrado.</td></tr>
            ) : afiliados.map((a) => (
              <tr key={a.id}>
                <td>{a.nome || "-"}</td>
                <td>{a.email}</td>
                <td>{a.funis}</td>
                <td>{a.codigos}</td>
                <td>{a.dominios}</td>
                <td>{a.ativo ? <span className="inline-flex h-5 items-center rounded-4xl bg-success/10 px-2 text-xs font-medium whitespace-nowrap text-success dark:bg-success/20">sim</span> : <span className="inline-flex h-5 items-center rounded-4xl bg-destructive/10 px-2 text-xs font-medium whitespace-nowrap text-destructive dark:bg-destructive/20">não</span>}</td>
                <td>
                  {/* navegação não é ação primária: fica no botão neutro */}
                  <Link className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground shadow-xs h-8 px-2.5 cursor-pointer" href={`/admin/afiliados/${a.id}`}>Abrir / atribuir</Link>{" "}
                  <button
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-destructive/10 text-xs font-medium text-destructive shadow-xs h-8 px-2.5 cursor-pointer"
                    disabled={enviando}
                    onClick={() => {
                      // O afiliado leva junto domínios e códigos; e o acesso
                      // dele é o usuário com o mesmo vínculo.
                      const impacto = [
                        a.dominios ? `${a.dominios} domínio(s)` : null,
                        a.codigos ? `${a.codigos} código(s)` : null,
                        "o acesso ao painel",
                      ].filter(Boolean);
                      if (confirm(`Remover o afiliado ${a.nome || a.email}? Saem junto: ${impacto.join(", ")}.`)) {
                        chamar({ remover: true, id: a.id });
                      }
                    }}
                  >
                    Remover
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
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
        cupula: "O painel da Cúpula não respondeu.",
        pixel: "Pixel deve ter de 10 a 20 dígitos.",
        banco: "Falha no banco.",
      };
      setErro(motivos[String(d.motivo || "")] || "Não foi possível concluir.");
      return;
    }
    if (sucesso) setMsg(sucesso);
    setAlvoPixels(null);
    router.refresh();
  }

  return (
    <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10 mb-4">
      <h2>Registrar domínio do sistema (produtor)</h2>
      {erro && <div className="mb-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive dark:bg-destructive/20" role="alert">{erro}</div>}
      {msg && <div className="mb-3 rounded-lg border border-success/30 bg-success/10 px-4 py-3 text-sm text-success dark:bg-success/20" role="status">{msg}</div>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          chamar({ host: f.get("host"), funil: f.get("funil") }, "Domínio registrado e apontado via Cúpula.");
          e.currentTarget.reset();
        }}
      >
        <div className="flex flex-wrap items-end gap-3 [&>label]:flex-1 [&>label]:min-w-[170px] [&>label]:mb-0">
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs" style={{ flex: 2 }}>Domínio
            <input name="host" required placeholder="meuproduto.com" />
          </label>
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Funil de destino
            <select name="funil" defaultValue="">
              <option value="">(site principal da Cúpula)</option>
              {funis.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </select>
          </label>
        </div>
        <div className="mt-3">
          <button className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary text-sm font-medium text-primary-foreground shadow-xs min-h-9 px-2.5 cursor-pointer no-underline" type="submit">Registrar domínio</button>
        </div>
      </form>

      <div className="mt-4 w-full overflow-x-auto">
        <table className="w-full caption-bottom text-sm">
          <thead>
            <tr><th>Domínio</th><th>Funil</th><th>Status</th><th>Nameservers</th><th>Pixel</th><th>Para afiliados</th><th>Ações</th></tr>
          </thead>
          <tbody>
            {dominios.length === 0 ? (
              <tr><td colSpan={7} className="text-muted-foreground">Nenhum domínio do sistema.</td></tr>
            ) : dominios.map((d) => (
              <tr key={d.host}>
                <td className="font-mono text-xs">{d.host}</td>
                {/* funil vazio = site principal da Cúpula; se o funil de
                    destino foi apagado a linha vira NULL e cai no "-" */}
                <td>{d.funil || <span className="text-muted-foreground">site principal</span>}</td>
                <td><span className={d.status === "ativo" ? "selo ok" : "selo aviso"}>{d.status}</span></td>
                <td className="font-mono text-xs" style={{ maxWidth: 260 }}>{d.nameservers.join(", ") || "-"}</td>
                <td className="font-mono text-xs">{d.pixelId || "-"} {d.pixelTokenSalvo ? <span className="inline-flex h-5 items-center rounded-4xl bg-success/10 px-2 text-xs font-medium whitespace-nowrap text-success dark:bg-success/20">token</span> : null}</td>
                <td>{d.paraAfiliados ? <span className="inline-flex h-5 items-center rounded-4xl bg-success/10 px-2 text-xs font-medium whitespace-nowrap text-success dark:bg-success/20">sim</span> : <span className="inline-flex h-5 items-center rounded-4xl bg-destructive/10 px-2 text-xs font-medium whitespace-nowrap text-destructive dark:bg-destructive/20">não</span>}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <button className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground shadow-xs h-8 px-2.5 cursor-pointer" onClick={() => chamar({ host: d.host, verificar: true }, "Status conferido.")}>Verificar</button>{" "}
                  <button className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground shadow-xs h-8 px-2.5 cursor-pointer" onClick={() => setAlvoPixels(d)}>Pixel/Token</button>{" "}
                  <button className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground shadow-xs h-8 px-2.5 cursor-pointer" onClick={() => chamar({ host: d.host, paraAfiliados: !d.paraAfiliados })}>
                    {d.paraAfiliados ? "Tirar dos afiliados" : "Liberar afiliados"}
                  </button>{" "}
                  <button
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-destructive/10 text-xs font-medium text-destructive shadow-xs h-8 px-2.5 cursor-pointer"
                    onClick={() => {
                      if (confirm(`Remover ${d.host}?`)) chamar({ host: d.host, remover: true });
                    }}
                  >
                    Remover
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {alvoPixels && (
        <div className="mt-4 rounded-lg p-4 shadow-xs ring-1 ring-foreground/10">
          <h2>Pixel e Token de {alvoPixels.host}</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              chamar({ host: alvoPixels.host, pixels: true, pixelId: f.get("pixelId"), pixelToken: f.get("pixelToken") }, "Pixels gravados.");
            }}
          >
            <div className="flex flex-wrap items-end gap-3 [&>label]:flex-1 [&>label]:min-w-[170px] [&>label]:mb-0">
              <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Pixel ID
                <input name="pixelId" defaultValue={alvoPixels.pixelId} placeholder="123456789012345" />
              </label>
              <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Token CAPI {alvoPixels.pixelTokenSalvo ? "(salvo — deixe em branco para manter)" : ""}
                <input name="pixelToken" type="password" autoComplete="off" placeholder="EAAG..." />
              </label>
            </div>
            <div className="flex gap-2 mt-3">
              <button className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary text-sm font-medium text-primary-foreground shadow-xs min-h-9 px-2.5 cursor-pointer no-underline" type="submit">Salvar</button>
              <button className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background text-sm font-medium text-foreground shadow-xs min-h-9 px-2.5 cursor-pointer no-underline" type="button" onClick={() => setAlvoPixels(null)}>Cancelar</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

type PixelProdutor = { funil: string; idioma: string; pixelId: string; temToken: boolean; nome: string };

export function PixelsProdutorAdmin({ pixels, funis }: { pixels: PixelProdutor[]; funis: Funil[] }) {
  const router = useRouter();
  const [erro, setErro] = useState("");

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
    router.refresh();
  }

  return (
    <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10 mb-4">
      <h2>Pixel do produtor (fallback por funil/idioma)</h2>
      <Erro msg={erro} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          chamar({ funil: f.get("funil"), idioma: f.get("idioma"), pixelId: f.get("pixelId"), pixelToken: f.get("pixelToken"), nome: f.get("nome") });
          e.currentTarget.reset();
        }}
      >
        <div className="flex flex-wrap items-end gap-3 [&>label]:flex-1 [&>label]:min-w-[170px] [&>label]:mb-0">
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Funil
            <input name="funil" list="lista-funis-px" required placeholder="whatsapp" />
            <datalist id="lista-funis-px">
              {funis.map((f) => <option key={f.id} value={f.id} />)}
            </datalist>
          </label>
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Idioma
            <input name="idioma" defaultValue="en" required />
          </label>
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Pixel ID
            <input name="pixelId" required placeholder="123456789012345" />
          </label>
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Token CAPI
            <input name="pixelToken" type="password" autoComplete="off" placeholder="EAAG..." />
          </label>
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Nome
            <input name="nome" placeholder="[SPY INGLES]" />
          </label>
        </div>
        <div className="mt-3">
          <button className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary text-sm font-medium text-primary-foreground shadow-xs min-h-9 px-2.5 cursor-pointer no-underline" type="submit">Salvar</button>
        </div>
      </form>

      <div className="mt-4 w-full overflow-x-auto">
        <table className="w-full caption-bottom text-sm">
          <thead>
            <tr><th>Funil</th><th>Idioma</th><th>Pixel</th><th>Token</th><th>Nome</th><th></th></tr>
          </thead>
          <tbody>
            {pixels.length === 0 ? (
              <tr><td colSpan={6} className="text-muted-foreground">Nenhum pixel do produtor cadastrado.</td></tr>
            ) : pixels.map((p) => (
              <tr key={`${p.funil}|${p.idioma}`}>
                <td className="font-mono text-xs">{p.funil}</td>
                <td>{p.idioma}</td>
                <td className="font-mono text-xs">{p.pixelId}</td>
                <td>{p.temToken ? <span className="inline-flex h-5 items-center rounded-4xl bg-success/10 px-2 text-xs font-medium whitespace-nowrap text-success dark:bg-success/20">salvo</span> : <span className="inline-flex h-5 items-center rounded-4xl bg-warning/10 px-2 text-xs font-medium whitespace-nowrap text-warning dark:bg-warning/20">sem token</span>}</td>
                <td>{p.nome || "-"}</td>
                <td>
                  <button
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-destructive/10 text-xs font-medium text-destructive shadow-xs h-8 px-2.5 cursor-pointer"
                    onClick={() => {
                      if (confirm(`Remover pixel ${p.funil}/${p.idioma}?`)) chamar({ remover: true, funil: p.funil, idioma: p.idioma });
                    }}
                  >
                    Remover
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
