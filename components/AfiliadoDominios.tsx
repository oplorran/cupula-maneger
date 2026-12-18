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
    <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10 mb-4">
      <h2>Cadastrar domínio</h2>
      {erro && <div className="mb-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive dark:bg-destructive/20" role="alert">{erro}</div>}
      {msg && <div className="mb-3 rounded-lg border border-success/30 bg-success/10 px-4 py-3 text-sm text-success dark:bg-success/20" role="status">{msg}</div>}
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
        <div className="flex flex-wrap items-end gap-3 [&>label]:flex-1 [&>label]:min-w-[170px] [&>label]:mb-0">
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs" style={{ flex: 2 }}>Domínio
            <input name="host" required placeholder="meusite.com" />
          </label>
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Funil
            <select name="funil" required>
              <option value="">Selecione...</option>
              {funis.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </select>
          </label>
        </div>
        {/* Pixel e token no cadastro: dominio sem par nao envia evento e o
            problema so aparece quando a venda nao e creditada. */}
        <div className="flex flex-wrap items-end gap-3 [&>label]:flex-1 [&>label]:min-w-[170px] [&>label]:mb-0">
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Pixel da Meta
            <input name="pixelId" required inputMode="numeric" pattern="\d{10,20}" placeholder="123456789012345" />
          </label>
          <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs" style={{ flex: 2 }}>Token da Meta (CAPI)
            <input name="pixelToken" required placeholder="EAAG..." />
          </label>
        </div>
        <div className="mt-3">
          <button className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary text-sm font-medium text-primary-foreground shadow-xs min-h-9 px-2.5 cursor-pointer no-underline" type="submit">Cadastrar domínio</button>
        </div>
      </form>

      <div className="mt-4 w-full overflow-x-auto">
        <table className="w-full caption-bottom text-sm">
          <thead>
            <tr><th>Domínio</th><th>Funil</th><th>Status</th><th>Nameservers</th><th>Pixel / Token</th><th>Ações</th></tr>
          </thead>
          <tbody>
            {dominios.length === 0 ? (
              <tr><td colSpan={6} className="text-muted-foreground">Você ainda não cadastrou domínios.</td></tr>
            ) : dominios.map((d) => (
              <tr key={d.host}>
                <td className="font-mono text-xs">{d.host}</td>
                <td>{d.funil || <span className="text-muted-foreground">funil apagado</span>}</td>
                <td><span className={d.status === "ativo" ? "selo ok" : "selo aviso"}>{d.status}</span></td>
                <td className="font-mono text-xs" style={{ maxWidth: 220 }}>{d.nameservers.join(", ") || "-"}</td>
                <td className="font-mono text-xs">
                  {d.pixelId || "-"} {d.pixelTokenSalvo ? <span className="inline-flex h-5 items-center rounded-4xl bg-success/10 px-2 text-xs font-medium whitespace-nowrap text-success dark:bg-success/20">token</span> : <span className="inline-flex h-5 items-center rounded-4xl bg-warning/10 px-2 text-xs font-medium whitespace-nowrap text-warning dark:bg-warning/20">sem token</span>}
                  {!d.pixelTokenSalvo && (
                    <div className="text-sm text-muted-foreground m-0 mb-3">Sem token, os eventos deste domínio caem no pixel do produtor.</div>
                  )}
                </td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <button className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground shadow-xs h-8 px-2.5 cursor-pointer" onClick={() => chamar({ host: d.host, verificar: true }, "Status conferido.")}>Verificar</button>{" "}
                  <button className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground shadow-xs h-8 px-2.5 cursor-pointer" onClick={() => setAlvoPixels(d)}>Pixel/Token</button>{" "}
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
              chamar({ host: alvoPixels.host, pixels: true, pixelId: f.get("pixelId"), pixelToken: f.get("pixelToken") }, "Pixel e token salvos.");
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
      <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10 mb-4">
        <h2>Meus produtos</h2>
        <p className="text-sm text-muted-foreground m-0 mb-3" style={{ marginBottom: 0 }}>
          Nenhum funil liberado para você ainda. O administrador atribui o funil e os códigos, e os links aparecem aqui.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10 mb-4">
        <h2>Minha identificação</h2>
        <div className="linha" style={{ gap: 10 }}>
          <span className="codigo-destaque">{codigo}</span>
          <button className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground shadow-xs h-8 px-2.5 cursor-pointer" onClick={() => copiar(codigo)}>{copiado === codigo ? "Copiado!" : "Copiar"}</button>
        </div>
        <p className="text-sm text-muted-foreground" style={{ marginBottom: 0 }}>
          O código de comissão é <b>de cada produto</b>: ele já vem dentro do link abaixo. O que você divulga é o link do
          produto — não troque o código dele pelo de outro passo.
        </p>
      </div>

      {funis.map((f) => {
        const nome = checkouts.find((c) => c.funil === f)?.funilNome || f;
        return (
          <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10 mb-4" key={f}>
            <h2>{nome}</h2>
            <div className="w-full overflow-x-auto">
              <table className="w-full caption-bottom text-sm">
                <thead>
                  <tr><th>Idioma</th><th>Produto</th><th>Código</th><th>Link (divulgar)</th><th></th></tr>
                </thead>
                <tbody>
                  {checkouts.filter((c) => c.funil === f).map((c) => (
                    <tr key={`${c.funil}|${c.idioma}|${c.produto}`}>
                      <td>{c.idioma}</td>
                      <td className="font-mono text-xs">{c.produto}</td>
                      <td>
                        {c.codigo ? (
                          <span className="font-mono text-xs">{c.codigo}</span>
                        ) : (
                          <span className="inline-flex h-5 items-center rounded-4xl bg-warning/10 px-2 text-xs font-medium whitespace-nowrap text-warning dark:bg-warning/20">sem código</span>
                        )}
                      </td>
                      <td className="font-mono text-xs break-all" style={{ maxWidth: 360 }}>
                        {c.link || <span className="text-muted-foreground">funil sem site</span>}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {/* Sem código o gateway devolve 409: o link existe mas não
                            atribui a ninguém. Copiar mesmo assim mandava o
                            afiliado divulgar um link que não paga. */}
                        {c.link ? (
                          <>
                            <button
                              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground shadow-xs h-8 px-2.5 cursor-pointer"
                              onClick={() => copiar(c.link)}
                              disabled={!c.codigo}
                              title={c.codigo ? "Copiar link" : "Sem código neste produto: o checkout recusa a venda"}
                            >
                              {copiado === c.link ? "Copiado!" : "Copiar link"}
                            </button>{" "}
                            <a
                              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground shadow-xs h-8 px-2.5 cursor-pointer"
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
        <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10 mb-4 text-muted-foreground">O administrador ainda não cadastrou produtos neste funil.</div>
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
    <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10 mb-4">
      <h2>Robô de teste rápido (CS-004)</h2>
      <p className="text-sm text-muted-foreground" style={{ marginTop: 0 }}>
        Confere o protocolo de integração com o seu código: o checkout do funil (funil/idioma/produto) e o pixel do
        seu domínio.
      </p>
      <div className="flex flex-wrap items-end gap-3 [&>label]:flex-1 [&>label]:min-w-[170px] [&>label]:mb-0">
        <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Domínio (opcional)
          <input value={host} onChange={(e) => setHost(e.target.value)} placeholder="meusite.com" />
        </label>
        <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Funil
          <select value={funil} onChange={(e) => setFunil(e.target.value)}>
            {funis.map((f) => <option key={f.id} value={f.id}>{f.id}</option>)}
          </select>
        </label>
        <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Idioma
          <input value={idioma} onChange={(e) => setIdioma(e.target.value)} />
        </label>
        <label className="block mb-3 text-sm font-semibold text-muted-foreground [&_input]:block [&_input]:mt-1 [&_input]:h-9 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-input [&_input]:bg-transparent [&_input]:px-2.5 [&_input]:py-1 [&_input]:text-base [&_input]:text-foreground [&_input]:shadow-xs [&_select]:block [&_select]:mt-1 [&_select]:h-9 [&_select]:w-full [&_select]:min-w-0 [&_select]:rounded-md [&_select]:border [&_select]:border-input [&_select]:bg-transparent [&_select]:px-2.5 [&_select]:py-1 [&_select]:text-base [&_select]:shadow-xs">Produto
          <input value={slot} onChange={(e) => setSlot(e.target.value)} />
        </label>
      </div>
      <div className="mt-3">
        <button className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary text-sm font-medium text-primary-foreground shadow-xs min-h-9 px-2.5 cursor-pointer no-underline" onClick={testar} disabled={carregando || !funil}>
          {carregando ? "Testando..." : "Rodar teste"}
        </button>
      </div>
      {res && <pre className="font-mono text-xs resultado-bruto mt-3">{res}</pre>}
    </div>
  );
}
