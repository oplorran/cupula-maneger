"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Funil = { id: string; nome: string; projeto: string; site_cupula: string | null; base_url: string; ativo: boolean; ordem: number; idiomas: string };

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
            <tr><th>Id</th><th>Nome</th><th>Projeto</th><th>Site Cúpula</th><th>URL base</th><th>Idiomas</th><th>Ativo</th><th></th></tr>
          </thead>
          <tbody>
            {funis.length === 0 ? (
              <tr><td colSpan={8} style={{ color: "var(--mudo)" }}>Nenhum funil cadastrado.</td></tr>
            ) : funis.map((f) => (
              <tr key={f.id}>
                <td className="mono">{f.id}</td>
                <td>{f.nome}</td>
                <td>{f.projeto || "-"}</td>
                <td>{f.site_cupula || "-"}</td>
                <td className="mono quebra">{f.base_url || "-"}</td>
                <td className="mono">{f.idiomas || "en"}</td>
                <td>{f.ativo ? <span className="selo ok">sim</span> : <span className="selo">não</span>}</td>
                <td style={{ whiteSpace: "nowrap" }}>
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

type Link = { funil: string; idioma: string; produto: string; link: string; plataforma: string; parametro: string };

export function CheckoutsAdmin({ links, funis }: { links: Link[]; funis: Funil[] }) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [filtro, setFiltro] = useState("");

  async function chamar(payload: Record<string, unknown>) {
    setErro("");
    const r = await fetch("/api/admin/checkouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.ok === false) {
      setErro("Não foi possível salvar o checkout. Confira funil e link.");
      return;
    }
    router.refresh();
  }

  const vistos = links.filter((l) => !filtro || l.funil === filtro);

  return (
    <div className="cartao">
      <h2>Cadastrar / atualizar checkout</h2>
      <Erro msg={erro} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          chamar({ funil: f.get("funil"), idioma: f.get("idioma"), produto: f.get("produto"), link: f.get("link") });
          e.currentTarget.reset();
        }}
      >
        <div className="form-linha">
          <label className="campo">Funil
            <input name="funil" list="lista-funis" required placeholder="whatsapp" />
            <datalist id="lista-funis">
              {funis.map((f) => <option key={f.id} value={f.id} />)}
            </datalist>
          </label>
          <label className="campo">Idioma
            <input name="idioma" defaultValue="en" required placeholder="en" />
          </label>
          <label className="campo">Produto (slot)
            <input name="produto" defaultValue="front" required placeholder="front, up1, up2..." />
          </label>
          <label className="campo" style={{ flex: 2 }}>
            Link do checkout
            <input name="link" required placeholder="https://go.centerpag.com/..." />
          </label>
        </div>
        <div style={{ marginTop: 12 }}>
          <button className="btn ok" type="submit">Salvar checkout</button>
        </div>
      </form>

      <div style={{ marginTop: 18, display: "flex", alignItems: "center", gap: 10 }}>
        <h2 style={{ margin: 0 }}>Checkouts cadastrados ({vistos.length})</h2>
        <select className="input" style={{ maxWidth: 220, marginTop: 0 }} value={filtro} onChange={(e) => setFiltro(e.target.value)}>
          <option value="">Todos os funis</option>
          {funis.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
        </select>
      </div>
      <div className="tabela-wrap" style={{ marginTop: 10 }}>
        <table className="tabela">
          <thead>
            <tr><th>Funil</th><th>Idioma</th><th>Produto</th><th>Link</th><th>Plataforma</th><th>Parâmetro</th><th></th></tr>
          </thead>
          <tbody>
            {vistos.length === 0 ? (
              <tr><td colSpan={7} style={{ color: "var(--mudo)" }}>Nenhum checkout cadastrado.</td></tr>
            ) : vistos.map((l) => (
              <tr key={`${l.funil}|${l.idioma}|${l.produto}`}>
                <td className="mono">{l.funil}</td>
                <td>{l.idioma}</td>
                <td>{l.produto}</td>
                <td className="mono quebra" style={{ maxWidth: 420 }}>{l.link || "-"}</td>
                <td><span className="selo">{l.plataforma}</span></td>
                <td className="mono">{l.parametro}</td>
                <td>
                  <button
                    className="btn pequeno perigo"
                    onClick={() => {
                      if (confirm(`Remover checkout ${l.funil}/${l.idioma}/${l.produto}?`)) {
                        chamar({ remover: true, funil: l.funil, idioma: l.idioma, produto: l.produto });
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

type Afiliado = { id: number; nome: string | null; email: string; codigo: string; codigo_perfectpay: string | null; ativo: boolean; dominios: number };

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
      setErro(d.motivo === "duplicado" ? "Código ou e-mail já cadastrado." : "Não foi possível salvar o afiliado.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="cartao">
      <h2>Cadastrar afiliado</h2>
      <Erro msg={erro} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          chamar({
            nome: f.get("nome"),
            email: f.get("email"),
            codigo: f.get("codigo"),
            codigo_perfectpay: f.get("codigo_perfectpay"),
            senha: f.get("senha"),
          });
          e.currentTarget.reset();
        }}
      >
        <div className="form-linha">
          <label className="campo">Nome
            <input name="nome" placeholder="Maria Silva" />
          </label>
          <label className="campo">E-mail de acesso
            <input name="email" type="email" required />
          </label>
          <label className="campo">Código (Paggins)
            <input name="codigo" required placeholder="AFF123" />
          </label>
          <label className="campo">Código PerfectPay
            <input name="codigo_perfectpay" placeholder="PPA12345" />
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
            <tr><th>Código</th><th>Nome</th><th>E-mail</th><th>PerfectPay</th><th>Domínios</th><th>Ativo</th><th></th></tr>
          </thead>
          <tbody>
            {afiliados.length === 0 ? (
              <tr><td colSpan={7} style={{ color: "var(--mudo)" }}>Nenhum afiliado cadastrado.</td></tr>
            ) : afiliados.map((a) => (
              <tr key={a.id}>
                <td className="mono">{a.codigo}</td>
                <td>{a.nome || "-"}</td>
                <td>{a.email}</td>
                <td className="mono">{a.codigo_perfectpay || "-"}</td>
                <td>{a.dominios}</td>
                <td>{a.ativo ? <span className="selo ok">sim</span> : <span className="selo">não</span>}</td>
                <td>
                  <Link className="btn pequeno" href={`/admin/afiliados/${a.id}`}>Códigos</Link>{" "}
                  <button
                    className="btn pequeno perigo"
                    onClick={() => {
                      if (confirm(`Remover o afiliado ${a.codigo}?`)) chamar({ remover: true, id: a.id, codigo: a.codigo });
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

type CodigoSlot = { id: number; funil: string; idioma: string; slot: string; plataforma: string; codigo: string; upsell: boolean };
type Buraco = { funil: string; idioma: string; slot: string; plataforma: string; upsell: boolean };
type SlotCadastrado = { funil: string; idioma: string; slot: string; link: string; upsell: boolean; plataforma: string };
type Liberacao = { id: string; nome: string; ativo: boolean; idiomas: string[]; liberado: boolean };

/**
 * Funil como produto: o que este afiliado pode vender.
 *
 * O gateway checa a linha daqui antes de devolver checkout. Sem liberação, o
 * afiliado recebe 403 mesmo com código cadastrado — é o que impede o funil de
 * vazar para quem o produtor não autorizou.
 */
export function AfiliadoFunis({ afiliadoId, funis }: { afiliadoId: number; funis: Liberacao[] }) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [lista, setLista] = useState(funis);

  async function alternar(funil: string, liberado: boolean) {
    setErro("");
    const r = await fetch("/api/admin/afiliados/funis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ afiliadoId, funil, liberado }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.ok === false) {
      setErro("Não foi possível alterar a liberação.");
      return;
    }
    setLista(d.funis || lista);
    router.refresh();
  }

  return (
    <div className="cartao">
      <h2>Produtos liberados</h2>
      <p className="dica">
        O funil só vende para quem está liberado aqui. Revogar não apaga os códigos: só fecha a porta e o gateway
        devolve <span className="mono">funil_nao_liberado</span>.
      </p>
      <Erro msg={erro} />
      <div className="tabela-wrap">
        <table className="tabela">
          <thead>
            <tr><th>Funil</th><th>Idiomas</th><th>Situação do funil</th><th>Liberado</th><th></th></tr>
          </thead>
          <tbody>
            {lista.length === 0 ? (
              <tr><td colSpan={5} style={{ color: "var(--mudo)" }}>Nenhum funil cadastrado pelo admin ainda.</td></tr>
            ) : lista.map((f) => (
              <tr key={f.id}>
                <td className="mono">{f.id}</td>
                <td className="mono">{f.idiomas.length ? f.idiomas.join(", ") : "—"}</td>
                <td>{f.ativo ? <span className="selo ok">ativo</span> : <span className="selo">inativo</span>}</td>
                <td>{f.liberado ? <span className="selo ok">sim</span> : <span className="selo">não</span>}</td>
                <td>
                  <button
                    className={`btn pequeno ${f.liberado ? "perigo" : "ok"}`}
                    onClick={() => alternar(f.id, !f.liberado)}
                  >
                    {f.liberado ? "Revogar" : "Liberar"}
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
 * Códigos por produto do afiliado.
 *
 * A grade mostra TODO slot que tem checkout cadastrado, não só o que já tem
 * código: slot vazio é a informação que importa. Upsell sem código próprio sai
 * com o código do front e a PerfectPay não credita o produto — a venda vira
 * tráfego do produtor, sem erro em lugar nenhum.
 */
export function AfiliadoCodigos({
  afiliadoId,
  codigos,
  buracos,
  slots,
}: {
  afiliadoId: number;
  codigos: CodigoSlot[];
  buracos: Buraco[];
  slots: SlotCadastrado[];
}) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ funil: "", idioma: "en", slot: "front", codigo: "" });

  async function chamar(payload: Record<string, unknown>, sucesso = "") {
    setErro("");
    setMsg("");
    const r = await fetch("/api/admin/afiliados/codigos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ afiliadoId, ...payload }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.ok === false) {
      setErro(
        d.motivo === "em_uso"
          ? "Esse código já pertence a outro afiliado."
          : d.motivo === "formato"
            ? "Código inválido: use PPA… (PerfectPay) ou o formato Paggins."
            : "Não foi possível salvar.",
      );
      return;
    }
    setMsg(sucesso);
    router.refresh();
  }

  const tem = new Map(codigos.map((c) => [`${c.funil}|${c.idioma}|${c.slot}`, c]));

  return (
    <div className="cartao">
      <p className="dica">
        Um código por produto. O <b>front</b> e cada <b>upsell</b> têm código próprio na PerfectPay — usar o do front no
        upsell faz a venda entrar como tráfego do produtor.
      </p>

      <Erro msg={erro} />
      {msg ? <div className="alerta ok">{msg}</div> : null}

      <div className="tabela-wrap">
        <table className="tabela">
          <thead>
            <tr><th>Funil</th><th>Idioma</th><th>Produto</th><th>Plataforma</th><th>Código</th><th>Estado</th><th></th></tr>
          </thead>
          <tbody>
            {slots.length === 0 ? (
              <tr><td colSpan={7} style={{ color: "var(--mudo)" }}>Nenhum checkout cadastrado ainda.</td></tr>
            ) : slots.map((s) => {
              const c = tem.get(`${s.funil}|${s.idioma}|${s.slot}`);
              return (
                <tr key={`${s.funil}|${s.idioma}|${s.slot}`}>
                  <td>{s.funil}</td>
                  <td>{s.idioma}</td>
                  <td>
                    {s.slot}
                    {s.upsell ? <span className="selo" style={{ marginLeft: 6 }}>upsell</span> : null}
                  </td>
                  <td>{c?.plataforma || s.plataforma || "-"}</td>
                  <td className="mono">{c?.codigo || "—"}</td>
                  <td>
                    {c ? (
                      <span className="selo ok">ok</span>
                    ) : s.upsell ? (
                      <span className="selo perigo">vazio</span>
                    ) : (
                      <span className="selo">vazio</span>
                    )}
                  </td>
                  <td style={{ display: "flex", gap: 6 }}>
                    <button
                      className="btn pequeno"
                      onClick={() => setForm({ funil: s.funil, idioma: s.idioma, slot: s.slot, codigo: c?.codigo || "" })}
                    >
                      Definir
                    </button>
                    {c ? (
                      <button className="btn pequeno perigo" onClick={() => chamar({ remover: true, id: c.id }, "Código removido.")}>
                        Tirar
                      </button>
                    ) : null}
                  </td>
                </tr>
              );
            })}
            {buracos.filter((b) => b.upsell).length ? (
              <tr>
                <td colSpan={7} style={{ color: "var(--mudo)" }}>
                  {buracos.filter((b) => b.upsell).length} upsell(s) sem código — upsell vazio vende com o código do
                  front e a plataforma pode não creditar.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <form
        className="form-linha"
        style={{ marginTop: 16 }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!form.funil || !form.codigo) {
            setErro("Escolha o funil e informe o código.");
            return;
          }
          chamar(form, "Código salvo.");
          setForm({ ...form, codigo: "" });
        }}
      >
        <label className="campo">Funil
          <input value={form.funil} onChange={(e) => setForm({ ...form, funil: e.target.value })} placeholder="insta" required />
        </label>
        <label className="campo">Idioma
          <input value={form.idioma} onChange={(e) => setForm({ ...form, idioma: e.target.value })} placeholder="en" required />
        </label>
        <label className="campo">Produto
          <input value={form.slot} onChange={(e) => setForm({ ...form, slot: e.target.value })} placeholder="front, up1..." required />
        </label>
        <label className="campo">Código (PPA… ou Paggins)
          <input value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value })} placeholder="PPA269L5" required />
        </label>
        <button className="btn" type="submit">Salvar</button>
      </form>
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
