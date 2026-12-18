"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { linkDoProduto as linkDe } from "@/lib/link-produto";

type Produto = { idioma: string; slot: string; link: string; plataforma: string; codigo: string };
type Funil = { id: string; nome: string; base_url: string; ativo: boolean; liberado: boolean; produtos: Produto[]; faltando: number };

const PLATAFORMA: Record<string, string> = { perfectpay: "PerfectPay", paggins: "Paggins" };
/**
 * Atribuir um funil ao afiliado, com os códigos de cada produto.
 *
 * É uma tela só de propósito: liberar sem código deixava upsell vendendo como
 * tráfego do produtor, e o aviso disso precisa estar onde a pessoa decide.
 */
export function AfiliadoAtribuicao({
  afiliadoId,
  funis,
}: {
  afiliadoId: number;
  funis: Funil[];
}) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [aberto, setAberto] = useState<string>("");
  const [rascunho, setRascunho] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState<string>("");

  const chave = (funil: string, p: Produto) => `${funil}|${p.idioma}|${p.slot}`;
  const valor = (funil: string, p: Produto) => rascunho[chave(funil, p)] ?? p.codigo;

  async function enviar(f: Funil, liberado: boolean) {
    setErro("");
    setMsg("");
    setEnviando(f.id);
    // Sem filtro: o backend trata código vazio como "apagar". Filtrando aqui,
    // limpar o campo não chegava ao banco e o código antigo continuava valendo.
    const codigos = f.produtos.map((p) => ({ idioma: p.idioma, slot: p.slot, codigo: valor(f.id, p) }));
    try {
      const r = await fetch("/api/admin/afiliados/atribuicao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ afiliadoId, funil: f.id, liberado, codigos }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.ok === false) {
        const motivos: Record<string, string> = {
          formato: `Formato do código não bate com a plataforma do checkout (${d.detalhe || ""}). Use PPA… na PerfectPay e o código da conta na Paggins.`,
          em_uso: `O código ${d.detalhe || ""} já pertence a outro afiliado.`,
          plataforma: `O checkout ${d.detalhe || ""} não aceita código de afiliado.`,
          dados: "Dados incompletos.",
        };
        setErro(motivos[String(d.motivo || "")] || "Não foi possível salvar.");
        return;
      }
      // O backend devolve `faltando`: salvar com buraco é permitido, mas o
      // aviso precisa aparecer senão a pessoa acha que está tudo pronto.
      const faltando = Number(d.faltando || 0);
      if (liberado && faltando > 0) {
        setMsg(`Funil "${f.nome}" atribuído, mas ${faltando} produto(s) seguem sem código: esses passos vendem como tráfego do produtor.`);
      } else {
        setMsg(liberado ? `Funil "${f.nome}" atribuído.` : `Funil "${f.nome}" revogado.`);
      }
      setRascunho({});
      router.refresh();
    } catch {
      setErro("Sem conexão com o servidor.");
    } finally {
      setEnviando("");
    }
  }

  if (!funis.length) {
    return (
      <div className="cartao">
        <h2>Funis atribuídos</h2>
        <p className="dica" style={{ marginBottom: 0 }}>Nenhum funil cadastrado ainda. Cadastre em <b>Funis</b> antes de atribuir.</p>
      </div>
    );
  }

  return (
    <div className="cartao">
      <h2>Funis atribuídos</h2>
      <p className="dica">
        Abra o funil, informe o código de cada produto e salve. Liberar um funil <b>sem</b> o código do upsell faz a venda
        desse passo entrar como tráfego do produtor.
      </p>
      {erro && <div className="alerta erro" role="alert">{erro}</div>}
      {msg && <div className="alerta ok" role="status">{msg}</div>}

      {/* `<ul>/<li>` de verdade: antes eram divs com classe de lista, sem papel
          de lista para o leitor de tela. */}
      <ul className="lista-limpa">
        {funis.map((f) => {
          const expandido = aberto === f.id;
          return (
            <li key={f.id}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <button className="btn pequeno" onClick={() => setAberto(expandido ? "" : f.id)}>
                  {expandido ? "Fechar" : "Abrir"}
                </button>
                <b>{f.nome}</b> <span className="mono">{f.id}</span>
                {f.ativo ? <span className="selo marca">funil ativo</span> : <span className="selo erro">funil desligado</span>}
                {f.liberado ? <span className="selo ok">atribuído</span> : <span className="selo neutro">não atribuído</span>}
                {f.liberado && f.faltando > 0 ? (
                  <span className="selo aviso">{f.faltando} produto(s) sem código</span>
                ) : null}
                <span style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
                  {f.liberado ? (
                    <button
                      className="btn pequeno perigo"
                      disabled={enviando === f.id}
                      aria-busy={enviando === f.id}
                      onClick={() => {
                        // Revogar tira o link do afiliado do ar na hora. Sem
                        // avisar, ele descobre pelo cliente reclamando.
                        const comCodigo = f.produtos.filter((p) => p.codigo).length;
                        const aviso = comCodigo
                          ? `Revogar ${f.nome}? O link deste funil para de funcionar. Os ${comCodigo} código(s) já preenchidos continuam salvos e voltam se você atribuir de novo.`
                          : `Revogar ${f.nome}? O link deste funil para de funcionar.`;
                        if (confirm(aviso)) enviar(f, false);
                      }}
                    >
                      Revogar
                    </button>
                  ) : (
                    <button className="btn pequeno ok" onClick={() => enviar(f, true)} disabled={enviando === f.id} aria-busy={enviando === f.id}>
                      Atribuir
                    </button>
                  )}
                </span>
              </div>

              {expandido ? (
                <div className="esp-topo">
                  {f.produtos.length === 0 ? (
                    <p className="dica" style={{ margin: 0 }}>
                      Este funil não tem checkout cadastrado. Cadastre os produtos na tela <b>Funis → {f.nome}</b>.
                    </p>
                  ) : (
                    <div className="tabela-wrap">
                      <table className="tabela">
                        <thead>
                          <tr><th>Idioma</th><th>Produto</th><th>Plataforma</th><th>Código</th><th>Link pronto</th></tr>
                        </thead>
                        <tbody>
                          {f.produtos.map((p) => {
                            const link = linkDe(f.base_url, p, valor(f.id, p));
                            return (
                              <tr key={chave(f.id, p)}>
                                <td>{p.idioma}</td>
                                <td className="mono">{p.slot}</td>
                                <td>
                                  <span className="selo">{PLATAFORMA[p.plataforma] || p.plataforma || "-"}</span>
                                </td>
                                <td>
                                  <input
                                    className="input"
                                    style={{ minWidth: 140 }}
                                    placeholder={p.plataforma === "paggins" ? "código da conta" : "PPA…"}
                                    value={valor(f.id, p)}
                                    aria-label={`Código de ${p.idioma}/${p.slot}`}
                                    // Vazio é permitido (apaga), mas avisa antes de
                                    // salvar: o slot fica vendendo sem atribuição.
                                    aria-invalid={!valor(f.id, p).trim()}
                                    onChange={(e) => setRascunho({ ...rascunho, [chave(f.id, p)]: e.target.value })}
                                  />
                                  {!valor(f.id, p).trim() ? (
                                    <span className="erro-campo" style={{ fontWeight: 500 }}>vazio</span>
                                  ) : null}
                                </td>
                                <td>
                                  {link ? (
                                    <a className="btn pequeno" href={link} target="_blank" rel="noreferrer">Abrir</a>
                                  ) : (
                                    <span className="vazio texto-xs">sem site/base</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      <div style={{ marginTop: 10 }}>
                        <button className="btn ok" onClick={() => enviar(f, true)} disabled={enviando === f.id} aria-busy={enviando === f.id}>
                          {enviando === f.id ? "Salvando…" : "Salvar funil"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export { linkDoProduto as linkDe } from "@/lib/link-produto";
