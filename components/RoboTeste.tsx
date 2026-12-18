"use client";

import { useEffect, useRef, useState } from "react";

type Funil = { id: string; nome: string; base_url: string; idiomas: string[] };

type Evento = { em: number; tipo: string; rotulo: string; detalhe: string };
type Veredito = { ok: boolean; motivos: string[]; eventos: string[] };

const ROTULO: Record<string, string> = {
  pagina: "Página",
  foto: "Foto do perfil",
  pixel: "Pixel",
  capi: "CAPI",
  checkout: "Checkout",
};

const MOTIVOS: Record<string, string> = {
  sessao_expirada: "A sessão do robô expirou. Rode de novo.",
  funil: "Este funil não existe ou está desligado.",
  funil_sem_base_url: "O funil ainda não tem endereço publicado.",
  banco: "Não foi possível abrir o robô agora.",
  sessao: "Sessão do robô não informada.",
};

/**
 * Robô de teste (CS-004).
 *
 * Carrega o funil de verdade num iframe e confere o PROTOCOLO de integração:
 * que o código do afiliado vai junto no checkout, que o pixel é o do domínio
 * do afiliado e que os eventos saem para o CAPI. Não julga layout — layout
 * muda toda semana e o veredito envelheceria junto.
 *
 * O que o iframe faz chega por `postMessage`; o esperado é lido da sessão no
 * banco, então o iframe não consegue "aprovar" a si mesmo.
 */
export function RoboTeste({ funis, codigo, admin = false }: { funis: Funil[]; codigo?: string; admin?: boolean }) {
  const [funil, setFunil] = useState(funis[0]?.id || "");
  const [idioma, setIdioma] = useState(funis[0]?.idiomas[0] || "en");
  const [alvo, setAlvo] = useState("");
  const [sessao, setSessao] = useState("");
  const [url, setUrl] = useState("");
  const [erro, setErro] = useState("");
  const [rodando, setRodando] = useState(false);
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [veredito, setVeredito] = useState<Veredito | null>(null);

  // Acumuladores do veredito. Vão em ref (e não em estado) para o listener de
  // postMessage enxergar sempre o conjunto atual, sem closure velha.
  const pixels = useRef<string[]>([]);
  const capi = useRef<string[]>([]);
  const checkout = useRef("");
  const sessaoAtual = useRef("");
  const jaJulgou = useRef(false);

  const funilSel = funis.find((f) => f.id === funil);

  // Troca de funil troca os idiomas: derivar evita um efeito só para corrigir
  // o estado, e mantém longe um idioma que o funil novo não publica (404).
  const idiomasDisponiveis = funilSel?.idiomas.length ? funilSel.idiomas : ["en"];
  const idiomaEfetivo = idiomasDisponiveis.includes(idioma) ? idioma : idiomasDisponiveis[0];

  async function julgar() {
    if (jaJulgou.current) return;
    jaJulgou.current = true;
    setRodando(false);
    try {
      const r = await fetch("/api/robo/resultado", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessao: sessaoAtual.current, checkout: checkout.current, pixels: pixels.current, capi: capi.current }),
      });
      const d = await r.json();
      if (!d.encontrado) setErro(MOTIVOS[String(d.motivo)] || String(d.motivo || "Falha ao julgar."));
      else setVeredito({ ok: Boolean(d.ok), motivos: d.motivos || [], eventos: d.eventos || [] });
    } catch {
      setErro("Não foi possível julgar agora.");
    }
  }

  async function iniciar() {
    setErro("");
    setVeredito(null);
    setEventos([]);
    pixels.current = [];
    capi.current = [];
    checkout.current = "";
    jaJulgou.current = false;

    try {
      const r = await fetch("/api/robo/sessao", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ funil, idioma: idiomaEfetivo, alvo }),
      });
      const d = await r.json();
      if (!d.ok) {
        setErro(MOTIVOS[String(d.motivo)] || String(d.motivo || "Falha ao abrir o robô."));
        return;
      }
      sessaoAtual.current = d.sessao;
      setSessao(d.sessao);
      setUrl(d.url);
      setRodando(true);
    } catch {
      setErro("Não foi possível abrir o robô agora.");
    }
  }

  useEffect(() => {
    function receber(e: MessageEvent) {
      const d = e.data as Record<string, unknown> | null;
      if (!d || d.cupulaRobo !== 1) return;
      if (!sessaoAtual.current || d.sessao !== sessaoAtual.current) return;

      const tipo = String(d.tipo || "");
      if (!ROTULO[tipo]) return;
      const detalhe =
        tipo === "pagina" || tipo === "checkout" || tipo === "foto"
          ? String(d.url || "")
          : [String(d.acao || ""), String(d.nome || ""), String(d.pixel || "")].filter(Boolean).join(" ");

      setEventos((v) => [...v, { em: Date.now(), tipo, rotulo: ROTULO[tipo], detalhe }]);

      if (tipo === "pixel" && d.pixel) pixels.current = [...new Set([...pixels.current, String(d.pixel)])];
      if (tipo === "capi") capi.current = [...capi.current, String(d.nome || "evento")];
      if (tipo === "checkout" && d.url) checkout.current = String(d.url);
    }
    window.addEventListener("message", receber);
    return () => window.removeEventListener("message", receber);
  }, []);

  // Chegar no checkout é o fim útil da jornada: julga na hora, sem esperar o
  // tempo todo. O prazo abaixo cobre o caso de nunca chegar.
  useEffect(() => {
    if (!sessao || jaJulgou.current || !checkout.current) return;
    julgar();
  });

  useEffect(() => {
    if (!rodando) return;
    const t = setTimeout(() => julgar(), 20000);
    return () => clearTimeout(t);
  }, [rodando]);

  function encerrar() {
    setRodando(false);
    setUrl("");
    if (sessao) fetch(`/api/robo/sessao?sessao=${encodeURIComponent(sessao)}`, { method: "DELETE" }).catch(() => {});
  }

  if (!funis.length) {
    return (
      <div className="cartao">
        <h2>Robô de teste</h2>
        <div className="vazio">{admin ? "Cadastre um funil para rodar o robô." : "Você ainda não tem funil liberado."}</div>
      </div>
    );
  }

  return (
    <div className="cartao">
      <h2>Robô de teste (CS-004)</h2>
      <p className="vazio texto-sm" style={{ marginTop: 0 }}>
        Abre o funil de verdade e confere se o seu código chega ao checkout, se o pixel é o do seu domínio e se os
        eventos saem para o CAPI.
      </p>

      <div className="form-linha">
        <label className="campo">Funil
          <select value={funil} onChange={(e) => setFunil(e.target.value)}>
            {funis.map((f) => <option key={f.id} value={f.id}>{f.nome || f.id}</option>)}
          </select>
        </label>
        <label className="campo">Idioma
          <select value={idiomaEfetivo} onChange={(e) => setIdioma(e.target.value)}>
            {idiomasDisponiveis.map((i) => <option key={i} value={i}>{i}</option>)}
          </select>
        </label>
        <label className="campo">Usuário ou telefone (opcional)
          <input value={alvo} onChange={(e) => setAlvo(e.target.value)} placeholder="@perfil ou telefone" />
        </label>
      </div>

      <div className="esp-topo" style={{ display: "flex", gap: "var(--e-2)", alignItems: "center", flexWrap: "wrap" }}>
        <button className="btn ok" onClick={iniciar} disabled={rodando || !funil || !idiomaEfetivo}>
          {rodando ? "Robô rodando..." : "Rodar robô"}
        </button>
        {url && <button className="btn" onClick={encerrar}>Fechar</button>}
        {codigo && <span className="mono texto-sm texto-mudo">código: {codigo}</span>}
      </div>

      {erro && <div className="alerta erro esp-topo">{erro}</div>}

      {url && (
        <div className="esp-topo">
          <iframe
            src={url}
            title="Robô de teste"
            style={{ width: "100%", height: 520, border: "1px solid var(--borda)", borderRadius: "var(--r-md)", background: "var(--superficie)" }}
          />
        </div>
      )}

      {eventos.length > 0 && (
        <div className="esp-topo">
          <h3 className="texto-sm">Linha do tempo</h3>
          <ul className="lista-timeline">
            {eventos.map((e, i) => (
              <li key={i}>
                <span className={`selo ${e.tipo === "checkout" ? "ok" : "neutro"}`}>{e.rotulo}</span>{" "}
                <span className="mono texto-sm quebra">{e.detalhe}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {veredito && (
        <div className={`alerta ${veredito.ok ? "ok" : "erro"} esp-topo`}>
          <strong>{veredito.ok ? "Protocolo aprovado" : "Protocolo reprovado"}</strong>
          {veredito.ok ? (
            <div className="texto-sm">Checkout com o código, pixel do domínio e CAPI identificados.</div>
          ) : (
            <ul className="texto-sm" style={{ margin: "var(--e-2) 0 0", paddingLeft: "1.2em" }}>
              {veredito.motivos.map((m, i) => <li key={i}>{m}</li>)}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
