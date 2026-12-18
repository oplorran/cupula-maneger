"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Funil = { id: string; nome: string; base_url: string };
type Dominio = {
  id: number; host: string; funil: string; status: string; cupulaId: string; nameservers: string[]; dns: string;
  pixelId: string; pixelTokenSalvo: boolean; tiktokId: string;
};

export function AfiliadoDominios({ dominios, funis }: { dominios: Dominio[]; funis: Funil[] }) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [alvoPixels, setAlvoPixels] = useState<Dominio | null>(null);

  async function chamar(payload: Record<string, unknown>, sucesso = "") {
    setErro("");
    setMsg("");
    // Sem `try/catch`, rede caída gerava promise rejeitada e a tela ficava
    // muda — o afiliado clicava e nada acontecia.
    let r: Response;
    try {
      r = await fetch("/api/afiliado/dominios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      setErro("Sem conexão com o servidor. Verifique a rede e tente de novo.");
      return;
    }
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.ok === false) {
      const motivos: Record<string, string> = {
        formato: "Informe um domínio válido (ex.: meusite.com).",
        funil: "Escolha um funil válido.",
        em_uso: "Este domínio já está cadastrado.",
        cupula: "O painel da Cúpula não respondeu. Tente de novo.",
        pixel: "Pixel deve ter de 10 a 20 dígitos.",
        token: "Informe o token da Meta (CAPI) deste domínio.",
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
      <h2>Cadastrar domínio</h2>
      {erro && <div className="alerta erro" role="alert">{erro}</div>}
      {msg && <div className="alerta ok" role="status">{msg}</div>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          chamar(
            { host: f.get("host"), funil: f.get("funil"), pixelId: f.get("pixelId"), pixelToken: f.get("pixelToken") },
            "Domínio cadastrado. Apontado via Cúpula.",
          );
          e.currentTarget.reset();
        }}
      >
        <div className="form-linha">
          <label className="campo" style={{ flex: 2 }}>Domínio
            <input name="host" required placeholder="meusite.com" />
          </label>
          <label className="campo">Funil
            <select name="funil" required>
              <option value="">Selecione...</option>
              {funis.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </select>
          </label>
        </div>
        {/* Pixel e token no cadastro: dominio sem par nao envia evento e o
            problema so aparece quando a venda nao e creditada. */}
        <div className="form-linha">
          <label className="campo">Pixel da Meta
            <input name="pixelId" required inputMode="numeric" pattern="\d{10,20}" placeholder="123456789012345" />
          </label>
          <label className="campo" style={{ flex: 2 }}>Token da Meta (CAPI)
            <input name="pixelToken" required placeholder="EAAG..." />
          </label>
        </div>
        <div className="esp-topo">
          <button className="btn ok" type="submit">Cadastrar domínio</button>
        </div>
      </form>

      <div className="tabela-wrap esp-topo-largo">
        <table className="tabela">
          <thead>
            <tr><th>Domínio</th><th>Funil</th><th>Status</th><th>Nameservers</th><th>Pixel / Token</th><th>Ações</th></tr>
          </thead>
          <tbody>
            {dominios.length === 0 ? (
              <tr><td colSpan={6} className="vazio">Você ainda não cadastrou domínios.</td></tr>
            ) : dominios.map((d) => (
              <tr key={d.host}>
                <td className="mono">{d.host}</td>
                <td>{d.funil || <span className="vazio">funil apagado</span>}</td>
                <td><span className={d.status === "ativo" ? "selo ok" : "selo aviso"}>{d.status}</span></td>
                <td className="mono" style={{ maxWidth: 220 }}>{d.nameservers.join(", ") || "-"}</td>
                <td className="mono">
                  {d.pixelId || "-"} {d.pixelTokenSalvo ? <span className="selo ok">token</span> : <span className="selo aviso">sem token</span>}
                  {!d.pixelTokenSalvo && (
                    <div className="dica">Sem token, os eventos deste domínio caem no pixel do produtor.</div>
                  )}
                </td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <button className="btn pequeno" onClick={() => chamar({ host: d.host, verificar: true }, "Status conferido.")}>Verificar</button>{" "}
                  <button className="btn pequeno" onClick={() => setAlvoPixels(d)}>Pixel/Token</button>{" "}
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
        <div className="painel-inline">
          <h2>Pixel e Token de {alvoPixels.host}</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              chamar({ host: alvoPixels.host, pixels: true, pixelId: f.get("pixelId"), pixelToken: f.get("pixelToken") }, "Pixel e token salvos.");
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
            <div className="acoes">
              <button className="btn ok" type="submit">Salvar</button>
              <button className="btn" type="button" onClick={() => setAlvoPixels(null)}>Cancelar</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

type Checkout = {
  funil: string; funilNome: string; idioma: string; produto: string; plataforma: string; parametro: string;
  codigo: string; link: string; entrada: string;
};

/**
 * Links do afiliado, um por produto.
 *
 * O link já sai com o código do slot (não o do front): ao contrário do que
 * parecia, cada produto tem o seu, e o do upsell não serve no front. Aqui o
 * afiliado copia o do produto que vai divulgar, sem montar URL na mão.
 */
export function AfiliadoLinks({
  codigo,
  checkouts,
  funisLiberados,
}: {
  codigo: string;
  checkouts: Checkout[];
  funisLiberados: number;
}) {
  const [copiado, setCopiado] = useState("");

  function copiar(texto: string) {
    navigator.clipboard?.writeText(texto).catch(() => {});
    setCopiado(texto);
    setTimeout(() => setCopiado(""), 1500);
  }

  const funis = Array.from(new Set(checkouts.map((c) => c.funil)));

  if (funisLiberados === 0) {
    return (
      <div className="cartao">
        <h2>Meus produtos</h2>
        <p className="dica" style={{ marginBottom: 0 }}>
          Nenhum funil liberado para você ainda. O administrador atribui o funil e os códigos, e os links aparecem aqui.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="cartao">
        <h2>Minha identificação</h2>
        <div className="linha" style={{ gap: 10 }}>
          <span className="codigo-destaque">{codigo}</span>
          <button className="btn pequeno" onClick={() => copiar(codigo)}>{copiado === codigo ? "Copiado!" : "Copiar"}</button>
        </div>
        <p className="vazio texto-sm" style={{ marginBottom: 0 }}>
          O código de comissão é <b>de cada produto</b>: ele já vem dentro do link abaixo. O que você divulga é o link do
          produto — não troque o código dele pelo de outro passo.
        </p>
      </div>

      {funis.map((f) => {
        const nome = checkouts.find((c) => c.funil === f)?.funilNome || f;
        return (
          <div className="cartao" key={f}>
            <h2>{nome}</h2>
            <div className="tabela-wrap">
              <table className="tabela">
                <thead>
                  <tr><th>Idioma</th><th>Produto</th><th>Código</th><th>Link (divulgar)</th><th></th></tr>
                </thead>
                <tbody>
                  {checkouts.filter((c) => c.funil === f).map((c) => (
                    <tr key={`${c.funil}|${c.idioma}|${c.produto}`}>
                      <td>{c.idioma}</td>
                      <td className="mono">{c.produto}</td>
                      <td>
                        {c.codigo ? (
                          <span className="mono">{c.codigo}</span>
                        ) : (
                          <span className="selo aviso">sem código</span>
                        )}
                      </td>
                      <td className="mono quebra" style={{ maxWidth: 360 }}>
                        {c.link || <span className="vazio">funil sem site</span>}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {/* Sem código o gateway devolve 409: o link existe mas não
                            atribui a ninguém. Copiar mesmo assim mandava o
                            afiliado divulgar um link que não paga. */}
                        {c.link ? (
                          <>
                            <button
                              className="btn pequeno"
                              onClick={() => copiar(c.link)}
                              disabled={!c.codigo}
                              title={c.codigo ? "Copiar link" : "Sem código neste produto: o checkout recusa a venda"}
                            >
                              {copiado === c.link ? "Copiado!" : "Copiar link"}
                            </button>{" "}
                            <a
                              className="btn pequeno"
                              href={c.link}
                              target="_blank"
                              rel="noreferrer"
                              // Abrir continua possível, mas sem código o
                              // checkout devolve 409 — avisamos antes do clique
                              // em vez de deixar o afiliado descobrir na tela
                              // de erro do gateway.
                              title={c.codigo ? "Abrir o checkout" : "Abre, mas o gateway recusa sem código (409)"}
                            >
                              Abrir
                            </a>
                          </>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}

      {funis.length === 0 && (
        <div className="cartao vazio">O administrador ainda não cadastrou produtos neste funil.</div>
      )}
    </>
  );
}

export function TesteCheckout({ funis, codigo }: { funis: Funil[]; codigo: string }) {
  const [host, setHost] = useState("");
  const [funil, setFunil] = useState(funis[0]?.id || "");
  const [idioma, setIdioma] = useState("en");
  const [slot, setSlot] = useState("front");
  const [res, setRes] = useState("");
  const [carregando, setCarregando] = useState(false);

  const motivos: Record<string, string> = {
    funil_indisponivel: "Funil desligado ou fora do catálogo.",
    idioma_indisponivel: "O funil não publicou esse idioma.",
    funil_nao_liberado: "Esse funil não está liberado para você.",
    afiliado_desconhecido: "Identificação de afiliado não encontrada.",
    codigo_do_slot: "Você não tem código cadastrado neste produto — peça ao administrador.",
    plataforma_sem_codigo: "O checkout deste produto não aceita código de afiliado.",
    checkout_nao_encontrado: "O administrador não cadastrou checkout para este produto.",
  };

  async function testar() {
    setCarregando(true);
    setRes("");
    try {
      const url = `/api/checkout/gateway?funil=${encodeURIComponent(funil)}&idioma=${encodeURIComponent(idioma)}&slot=${encodeURIComponent(slot)}&aff=${encodeURIComponent(codigo)}`;
      const r = await fetch(url);
      const d = await r.json();
      const partes: string[] = [];
      partes.push(d.ok ? `Checkout resolvido: ${d.url}` : `${motivos[String(d.motivo)] || d.motivo}`);
      if (host) {
        const rp = await fetch(`/api/pixel?host=${encodeURIComponent(host)}`);
        const dp = await rp.json();
        partes.push(dp.pixel_id ? `Pixel do domínio ${host}: ${dp.pixel_id}` : `Domínio ${host} sem pixel configurado`);
      }
      setRes(partes.join("\n"));
    } catch {
      setRes("Não foi possível testar agora.");
    }
    setCarregando(false);
  }

  return (
    <div className="cartao">
      <h2>Robô de teste rápido (CS-004)</h2>
      <p className="vazio texto-sm" style={{ marginTop: 0 }}>
        Confere o protocolo de integração com o seu código: o checkout do funil (funil/idioma/produto) e o pixel do
        seu domínio.
      </p>
      <div className="form-linha">
        <label className="campo">Domínio (opcional)
          <input value={host} onChange={(e) => setHost(e.target.value)} placeholder="meusite.com" />
        </label>
        <label className="campo">Funil
          <select value={funil} onChange={(e) => setFunil(e.target.value)}>
            {funis.map((f) => <option key={f.id} value={f.id}>{f.id}</option>)}
          </select>
        </label>
        <label className="campo">Idioma
          <input value={idioma} onChange={(e) => setIdioma(e.target.value)} />
        </label>
        <label className="campo">Produto
          <input value={slot} onChange={(e) => setSlot(e.target.value)} />
        </label>
      </div>
      <div className="esp-topo">
        <button className="btn ok" onClick={testar} disabled={carregando || !funil}>
          {carregando ? "Testando..." : "Rodar teste"}
        </button>
      </div>
      {res && <pre className="mono resultado-bruto esp-topo">{res}</pre>}
    </div>
  );
}
