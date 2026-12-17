"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Funil = { id: string; nome: string; projeto: string; site_cupula: string | null; base_url: string; ativo: boolean; ordem: number; idiomas: string; produtos?: number };

function Erro({ msg }: { msg: string }) {
  if (!msg) return null;
  return <div className="alerta erro">{msg}</div>;
}

export function FunisAdmin({ funis }: { funis: Funil[] }) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [editando, setEditando] = useState<Funil | null>(null);

  async function chamar(payload: Record<string, unknown>) {
    setErro("");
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
  }

  return (
    <div className="cartao">
      <h2>{editando ? `Editar funil: ${editando.nome}` : "Novo funil"}</h2>
      <p className="dica">
        O funil é o site. Cadastre o site na Cúpula e aponte o slug aqui; depois abra <b>Produtos</b> para cadastrar o
        checkout de cada passo. Sem produto, o funil não vende e o afiliado não tem link.
      </p>
      <Erro msg={erro} />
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
        <div className="form-linha">
          <label className="campo">Id (slug)
            <input name="id" defaultValue={editando?.id || ""} required placeholder="whatsapp" />
          </label>
          <label className="campo">Nome
            <input name="nome" defaultValue={editando?.nome || ""} required placeholder="WhatsApp Funnel" />
          </label>
          <label className="campo">Projeto
            <input name="projeto" defaultValue={editando?.projeto || ""} placeholder="whatsapp-funnel" />
          </label>
        </div>
        <div className="form-linha" style={{ marginTop: 12 }}>
          <label className="campo">Site na Cúpula
            <input name="site_cupula" defaultValue={editando?.site_cupula || ""} placeholder="whatsapp" />
          </label>
          <label className="campo">URL base
            <input name="base_url" defaultValue={editando?.base_url || ""} placeholder="https://whatsapp.cupulaserver.online" />
          </label>
          <label className="campo">Idiomas publicados
            <input name="idiomas" defaultValue={editando?.idiomas || "en"} placeholder="en,es,pt" />
          </label>
          <label className="campo">Ordem
            <input name="ordem" type="number" defaultValue={editando?.ordem ?? 0} />
          </label>
          <label className="campo">Ativo
            <select name="ativo" defaultValue={editando ? (editando.ativo ? "1" : "0") : "1"}>
              <option value="1">Sim</option>
              <option value="0">Não</option>
            </select>
          </label>
        </div>
        <div style={{ marginTop: 14, display: "flex", gap: 8 }}>
          <button className="btn ok" type="submit">{editando ? "Salvar" : "Cadastrar"}</button>
          {editando && <button className="btn" type="button" onClick={() => setEditando(null)}>Cancelar</button>}
        </div>
      </form>

      <div className="tabela-wrap" style={{ marginTop: 18 }}>
        <table className="tabela">
          <thead>
            <tr><th>Id</th><th>Nome</th><th>Projeto</th><th>Site Cúpula</th><th>URL base</th><th>Idiomas</th><th>Produtos</th><th>Ativo</th><th></th></tr>
          </thead>
          <tbody>
            {funis.length === 0 ? (
              <tr><td colSpan={9} style={{ color: "var(--mudo)" }}>Nenhum funil cadastrado.</td></tr>
            ) : funis.map((f) => (
              <tr key={f.id}>
                <td className="mono">{f.id}</td>
                <td>{f.nome}</td>
                <td>{f.projeto || "-"}</td>
                <td>{f.site_cupula || "-"}</td>
                <td className="mono quebra">{f.base_url || "-"}</td>
                <td className="mono">{f.idiomas || "en"}</td>
                <td>{f.produtos ? <span className="selo">{f.produtos}</span> : <span className="selo aviso">0 · não vende</span>}</td>
                <td>{f.ativo ? <span className="selo ok">sim</span> : <span className="selo">não</span>}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <Link className="btn pequeno" href={`/admin/funis/${f.id}`}>Produtos</Link>{" "}
                  <button className="btn pequeno" onClick={() => setEditando(f)}>Editar</button>{" "}
                  <button
                    className="btn pequeno perigo"
                    onClick={() => {
                      if (confirm(`Remover o funil ${f.id}?`)) chamar({ remover: true, id: f.id });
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

  async function chamar(payload: Record<string, unknown>, sucesso = "") {
    setErro("");
    setMsg("");
    const r = await fetch("/api/admin/afiliados", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: afiliado.id, ...payload }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.ok === false) {
      setErro(d.motivo === "duplicado" ? "Já existe afiliado com esse e-mail." : "Não foi possível salvar.");
      return;
    }
    setMsg(sucesso);
    router.refresh();
  }

  return (
    <div className="cartao">
      <h2>Dados do afiliado</h2>
      {erro && <div className="alerta erro">{erro}</div>}
      {msg && <div className="alerta ok">{msg}</div>}
      <form
        key={`${afiliado.id}-${afiliado.nome}-${afiliado.email}`}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          chamar({ nome: f.get("nome"), email: f.get("email"), senha: f.get("senha") }, "Cadastro atualizado.");
        }}
      >
        <div className="form-linha">
          <label className="campo">Nome
            <input name="nome" defaultValue={afiliado.nome} required />
          </label>
          <label className="campo">E-mail de acesso
            <input name="email" type="email" defaultValue={afiliado.email} required />
          </label>
          <label className="campo">Nova senha (opcional, mín. 6)
            <input name="senha" type="password" autoComplete="new-password" minLength={6} placeholder="deixe em branco para manter" />
          </label>
        </div>
        <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
          <button className="btn ok" type="submit">Salvar</button>
          <button
            className="btn"
            type="button"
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

  async function chamar(payload: Record<string, unknown>) {
    setErro("");
    const r = await fetch("/api/admin/checkouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ funil: funilId, ...payload }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.ok === false) {
      setErro("Não foi possível salvar. Confira o idioma e o link do checkout.");
      return;
    }
    setEditando(null);
    router.refresh();
  }

  return (
    <div className="cartao">
      <h2>{editando ? `Editar produto ${editando.idioma}/${editando.produto}` : "Novo produto"}</h2>
      <p className="dica">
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
        <div className="form-linha">
          <label className="campo">Idioma
            <select name="idioma" defaultValue={editando?.idioma || idiomas[0] || "en"}>
              {(idiomas.length ? idiomas : ["en"]).map((i) => <option key={i} value={i}>{i}</option>)}
            </select>
          </label>
          <label className="campo">Produto (slot)
            <input name="produto" defaultValue={editando?.produto || ""} required placeholder="front, up1, up2..." readOnly={Boolean(editando)} />
          </label>
          <label className="campo" style={{ flex: 2 }}>Link do checkout
            <input name="link" defaultValue={editando?.link || ""} required placeholder="https://go.centerpag.com/..." />
          </label>
        </div>
        <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
          <button className="btn ok" type="submit">{editando ? "Salvar" : "Cadastrar produto"}</button>
          {editando && <button className="btn" type="button" onClick={() => setEditando(null)}>Cancelar</button>}
        </div>
      </form>

      <div className="tabela-wrap" style={{ marginTop: 18 }}>
        <table className="tabela">
          <thead>
            <tr><th>Idioma</th><th>Produto</th><th>Link</th><th>Plataforma</th><th>Parâmetro</th><th></th></tr>
          </thead>
          <tbody>
            {produtos.length === 0 ? (
              <tr><td colSpan={6} style={{ color: "var(--mudo)" }}>Nenhum produto cadastrado. Sem produto o funil não vende.</td></tr>
            ) : produtos.map((p) => (
              <tr key={`${p.idioma}|${p.produto}`}>
                <td>{p.idioma}</td>
                <td className="mono">{p.produto}</td>
                <td className="mono quebra" style={{ maxWidth: 380 }}>{p.link}</td>
                <td>{p.plataforma === "outro" ? <span className="selo erro">outro</span> : <span className="selo">{p.plataforma}</span>}</td>
                <td className="mono">{p.parametro}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <button className="btn pequeno" onClick={() => setEditando(p)}>Editar</button>{" "}
                  <button
                    className="btn pequeno perigo"
                    onClick={() => {
                      if (confirm(`Remover o produto ${p.produto} (${p.idioma})?`)) {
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

  async function chamar(payload: Record<string, unknown>) {
    setErro("");
    const r = await fetch("/api/admin/afiliados", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.ok === false) {
      setErro(d.motivo === "duplicado" ? "E-mail já cadastrado." : "Não foi possível salvar o afiliado.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="cartao">
      <h2>Cadastrar afiliado</h2>
      <p className="dica">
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
        <div className="form-linha">
          <label className="campo">Nome
            <input name="nome" required placeholder="Maria Silva" />
          </label>
          <label className="campo">E-mail de acesso
            <input name="email" type="email" required />
          </label>
          <label className="campo">Senha do painel
            <input name="senha" type="password" required minLength={6} />
          </label>
        </div>
        <div style={{ marginTop: 12 }}>
          <button className="btn ok" type="submit">Cadastrar afiliado</button>
        </div>
      </form>

      <div className="tabela-wrap" style={{ marginTop: 18 }}>
        <table className="tabela">
          <thead>
            <tr><th>Nome</th><th>E-mail</th><th>Produtos liberados</th><th>Códigos</th><th>Domínios</th><th>Ativo</th><th></th></tr>
          </thead>
          <tbody>
            {afiliados.length === 0 ? (
              <tr><td colSpan={7} style={{ color: "var(--mudo)" }}>Nenhum afiliado cadastrado.</td></tr>
            ) : afiliados.map((a) => (
              <tr key={a.id}>
                <td>{a.nome || "-"}</td>
                <td>{a.email}</td>
                <td>{a.funis}</td>
                <td>{a.codigos}</td>
                <td>{a.dominios}</td>
                <td>{a.ativo ? <span className="selo ok">sim</span> : <span className="selo">não</span>}</td>
                <td>
                  <Link className="btn pequeno ok" href={`/admin/afiliados/${a.id}`}>Abrir / atribuir</Link>{" "}
                  <button
                    className="btn pequeno perigo"
                    onClick={() => {
                      if (confirm(`Remover o afiliado ${a.nome || a.email}?`)) chamar({ remover: true, id: a.id });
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
    <div className="cartao">
      <h2>Registrar domínio do sistema (produtor)</h2>
      {erro && <div className="alerta erro">{erro}</div>}
      {msg && <div className="alerta ok">{msg}</div>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          chamar({ host: f.get("host"), funil: f.get("funil") }, "Domínio registrado e apontado via Cúpula.");
          e.currentTarget.reset();
        }}
      >
        <div className="form-linha">
          <label className="campo" style={{ flex: 2 }}>Domínio
            <input name="host" required placeholder="meuproduto.com" />
          </label>
          <label className="campo">Funil de destino
            <select name="funil" defaultValue="">
              <option value="">(site principal da Cúpula)</option>
              {funis.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </select>
          </label>
        </div>
        <div style={{ marginTop: 12 }}>
          <button className="btn ok" type="submit">Registrar domínio</button>
        </div>
      </form>

      <div className="tabela-wrap" style={{ marginTop: 18 }}>
        <table className="tabela">
          <thead>
            <tr><th>Domínio</th><th>Funil</th><th>Status</th><th>Nameservers</th><th>Pixel</th><th>Para afiliados</th><th>Ações</th></tr>
          </thead>
          <tbody>
            {dominios.length === 0 ? (
              <tr><td colSpan={7} style={{ color: "var(--mudo)" }}>Nenhum domínio do sistema.</td></tr>
            ) : dominios.map((d) => (
              <tr key={d.host}>
                <td className="mono">{d.host}</td>
                <td>{d.funil || "-"}</td>
                <td><span className={d.status === "ativo" ? "selo ok" : "selo aviso"}>{d.status}</span></td>
                <td className="mono" style={{ maxWidth: 260 }}>{d.nameservers.join(", ") || "-"}</td>
                <td className="mono">{d.pixelId || "-"} {d.pixelTokenSalvo ? <span className="selo ok">token</span> : null}</td>
                <td>{d.paraAfiliados ? <span className="selo ok">sim</span> : <span className="selo">não</span>}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <button className="btn pequeno" onClick={() => chamar({ host: d.host, verificar: true }, "Status conferido.")}>Verificar</button>{" "}
                  <button className="btn pequeno" onClick={() => setAlvoPixels(d)}>Pixel/Token</button>{" "}
                  <button className="btn pequeno" onClick={() => chamar({ host: d.host, paraAfiliados: !d.paraAfiliados })}>
                    {d.paraAfiliados ? "Tirar dos afiliados" : "Liberar afiliados"}
                  </button>{" "}
                  <button
                    className="btn pequeno perigo"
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
        <div style={{ marginTop: 16, padding: 16, border: "1px solid var(--borda)", borderRadius: 10 }}>
          <h2>Pixel e Token de {alvoPixels.host}</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              chamar({ host: alvoPixels.host, pixels: true, pixelId: f.get("pixelId"), pixelToken: f.get("pixelToken") }, "Pixels gravados.");
            }}
          >
            <div className="form-linha">
              <label className="campo">Pixel ID
                <input name="pixelId" defaultValue={alvoPixels.pixelId} placeholder="123456789012345" />
              </label>
              <label className="campo">Token CAPI {alvoPixels.pixelTokenSalvo ? "(salvo — deixe em branco para manter)" : ""}
                <input name="pixelToken" type="password" autoComplete="off" placeholder="EAAG..." />
              </label>
            </div>
            <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
              <button className="btn ok" type="submit">Salvar</button>
              <button className="btn" type="button" onClick={() => setAlvoPixels(null)}>Cancelar</button>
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
    <div className="cartao">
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
        <div className="form-linha">
          <label className="campo">Funil
            <input name="funil" list="lista-funis-px" required placeholder="whatsapp" />
            <datalist id="lista-funis-px">
              {funis.map((f) => <option key={f.id} value={f.id} />)}
            </datalist>
          </label>
          <label className="campo">Idioma
            <input name="idioma" defaultValue="en" required />
          </label>
          <label className="campo">Pixel ID
            <input name="pixelId" required placeholder="123456789012345" />
          </label>
          <label className="campo">Token CAPI
            <input name="pixelToken" type="password" autoComplete="off" placeholder="EAAG..." />
          </label>
          <label className="campo">Nome
            <input name="nome" placeholder="[SPY INGLES]" />
          </label>
        </div>
        <div style={{ marginTop: 12 }}>
          <button className="btn ok" type="submit">Salvar</button>
        </div>
      </form>

      <div className="tabela-wrap" style={{ marginTop: 18 }}>
        <table className="tabela">
          <thead>
            <tr><th>Funil</th><th>Idioma</th><th>Pixel</th><th>Token</th><th>Nome</th><th></th></tr>
          </thead>
          <tbody>
            {pixels.length === 0 ? (
              <tr><td colSpan={6} style={{ color: "var(--mudo)" }}>Nenhum pixel do produtor cadastrado.</td></tr>
            ) : pixels.map((p) => (
              <tr key={`${p.funil}|${p.idioma}`}>
                <td className="mono">{p.funil}</td>
                <td>{p.idioma}</td>
                <td className="mono">{p.pixelId}</td>
                <td>{p.temToken ? <span className="selo ok">salvo</span> : <span className="selo aviso">sem token</span>}</td>
                <td>{p.nome || "-"}</td>
                <td>
                  <button
                    className="btn pequeno perigo"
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
