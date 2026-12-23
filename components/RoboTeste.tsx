"use client";

import { useEffect, useRef, useState } from "react";

import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FormField,
  Input,
  Mono,
  Select,
  StatusBadge,
} from "@/components/ui";
import { rotuloIdioma } from "@/lib/idioma-painel";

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
  url_invalida: "Use uma URL http(s) deste funil, de um domínio ligado a ele, ou local.",
  funil_nao_liberado: "Esse funil não está liberado para você.",
  banco: "Não foi possível abrir o robô agora.",
  sessao: "Sessão do robô não informada.",
};

function urlPadrao(base: string, idioma: string) {
  try {
    const u = new URL(base);
    u.pathname = u.pathname.replace(/\/+$/, "") + "/" + (idioma || "en") + "/";
    u.search = "";
    u.hash = "";
    return u.toString();
  } catch {
    return "";
  }
}

function idiomaDaUrl(url: string, idiomas: string[]) {
  try {
    const caminho = new URL(url).pathname;
    const m = caminho.match(/\/(en|pt|es|fr|it|de|pt-iso|es-iso)(\/|$)/);
    if (m && idiomas.includes(m[1])) return m[1];
  } catch {
    /* URL ainda incompleta enquanto a pessoa digita */
  }
  return "";
}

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
export function RoboTeste({
  funis,
  codigo,
  admin = false,
  idiomaFixo,
  funilFixo,
}: {
  funis: Funil[];
  codigo?: string;
  admin?: boolean;
  idiomaFixo?: string;
  funilFixo?: string;
}) {
  const [funil, setFunil] = useState(funilFixo || funis[0]?.id || "");
  const funilAtual = funilFixo || funil;
  const [idioma, setIdioma] = useState(idiomaFixo || (funis[0]?.idiomas.includes("en") ? "en" : funis[0]?.idiomas[0]) || "en");
  const [alvo, setAlvo] = useState("");
  const [urlEntrada, setUrlEntrada] = useState(urlPadrao(funis[0]?.base_url || "", funis[0]?.idiomas[0] || "en"));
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
  const urlEditada = useRef(false);

  const funilSel = funis.find((f) => f.id === funilAtual);

  // Troca de funil troca os idiomas: derivar evita um efeito só para corrigir
  // o estado, e mantém longe um idioma que o funil novo não publica (404).
  const idiomasDisponiveis = funilSel?.idiomas.length ? funilSel.idiomas : ["en"];
  const idiomaEfetivo = idiomaFixo
    ? idiomaFixo
    : idiomasDisponiveis.includes(idioma)
      ? idioma
      : idiomasDisponiveis.includes("en")
        ? "en"
        : idiomasDisponiveis[0];

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const urlQ = String(q.get("url") || "").trim();
    const idiomaQ = String(q.get("idioma") || "").trim().toLowerCase();
    const alvoQ = String(q.get("alvo") || "").trim();
    if (idiomaQ && !idiomaFixo) setIdioma(idiomaQ);
    if (alvoQ) setAlvo(alvoQ);
    if (urlQ) {
      urlEditada.current = true;
      setUrlEntrada(urlQ);
      const idiomaUrl = idiomaDaUrl(urlQ, funis[0]?.idiomas || []);
      if (idiomaUrl && !idiomaFixo) setIdioma(idiomaUrl);
    }
  }, [funis, idiomaFixo]);

  useEffect(() => {
    if (!idiomaFixo) return;
    urlEditada.current = false;
  }, [idiomaFixo]);

  useEffect(() => {
    if (urlEditada.current) return;
    const host = window.location.hostname;
    const local = host === "localhost" || host === "127.0.0.1";
    if (local && funilAtual === "insta") {
      setUrlEntrada("http://localhost:3100/" + idiomaEfetivo + "/");
      return;
    }
    setUrlEntrada(urlPadrao(funilSel?.base_url || "", idiomaEfetivo));
  }, [funilAtual, funilSel?.base_url, idiomaEfetivo]);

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
        body: JSON.stringify({ funil: funilAtual, idioma: idiomaEfetivo, alvo, url: urlEntrada }),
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
      try {
        const origemEsperada = url ? new URL(url).origin : "";
        if (origemEsperada && e.origin !== origemEsperada) return;
      } catch {
        return;
      }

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
  }, [url]);

  // Chegar no checkout é o fim útil da jornada: julga na hora, sem esperar o
  // tempo todo. O prazo abaixo cobre o caso de nunca chegar.
  useEffect(() => {
    if (!sessao || jaJulgou.current || !checkout.current) return;
    julgar();
  });

  useEffect(() => {
    if (!rodando) return;
    const t = setTimeout(() => julgar(), 90000);
    return () => clearTimeout(t);
  }, [rodando]);

  function encerrar() {
    setRodando(false);
    setUrl("");
    if (sessao) fetch(`/api/robo/sessao?sessao=${encodeURIComponent(sessao)}`, { method: "DELETE" }).catch(() => {});
  }

  if (!funis.length) {
    return (
      <Card className="mb-4">
        <CardHeader>
          <CardTitle>Robô de teste</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="m-0 text-sm text-muted-foreground">
            {admin ? "Cadastre um funil para rodar o robô." : "Você ainda não tem funil liberado."}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>Robô de teste</CardTitle>
        <CardDescription>
          Abre o funil de verdade. Avance até o checkout e pare no pagamento. O robô confere se o código chega ao
          checkout, qual pixel disparou (produto, domínio ou produtor) e se os eventos saem para o CAPI. Sucesso aqui
          significa protocolo ok, não compra aprovada.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-3">
          {funilFixo ? null : (
          <FormField label="Funil" htmlFor="robo-funil" className="mb-0">
            <Select
              value={funilAtual}
              onChange={(e) => {
                urlEditada.current = false;
                setFunil(e.target.value);
              }}
            >
              {funis.map((f) => <option key={f.id} value={f.id}>{f.nome || f.id}</option>)}
            </Select>
          </FormField>
          )}
          {idiomaFixo ? null : (
          <FormField label="Idioma" htmlFor="robo-idioma" className="mb-0">
            <Select
              value={idiomaEfetivo}
              onChange={(e) => {
                urlEditada.current = false;
                setIdioma(e.target.value);
              }}
            >
              {idiomasDisponiveis.map((i) => <option key={i} value={i}>{rotuloIdioma(i)}</option>)}
            </Select>
          </FormField>
          )}
          <FormField label="Usuário ou telefone (opcional)" htmlFor="robo-alvo" className="mb-0">
            <Input value={alvo} onChange={(e) => setAlvo(e.target.value)} placeholder="@perfil ou telefone" />
          </FormField>
        </div>

        <FormField
          label="URL do funil"
          htmlFor="robo-url"
          className="mt-4 mb-0"
          hint="Pode incluir caminho e parâmetros. Neste painel local o Insta abre em http://localhost:3100/en/. A partir da entrada, preencha o usuário."
        >
          <Input
            id="robo-url"
            value={urlEntrada}
            onChange={(e) => {
              urlEditada.current = true;
              setUrlEntrada(e.target.value);
              const idiomaUrl = idiomaDaUrl(e.target.value, idiomasDisponiveis);
              if (idiomaUrl && !idiomaFixo) setIdioma(idiomaUrl);
            }}
            placeholder="https://funil.exemplo/en/?aff=CODIGO"
          />
        </FormField>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button variante="primary" onClick={iniciar} disabled={rodando || !funilAtual || !idiomaEfetivo || !urlEntrada} carregando={rodando}>
            {rodando ? "Robô rodando..." : "Rodar robô"}
          </Button>
          {url && <Button variante="secondary" onClick={encerrar}>Fechar</Button>}
          {codigo && <Mono className="text-muted-foreground">código: {codigo}</Mono>}
        </div>

        {erro && <Alert tom="erro" papel="alert" className="mt-4">{erro}</Alert>}

        {(url || urlEntrada) && (
          <div className="mt-4 rounded-md border border-border bg-muted/50 p-3">
            <p className="m-0 mb-1 text-sm font-semibold text-muted-foreground">URL do teste</p>
            <Mono className="block break-all">{url || urlEntrada}</Mono>
          </div>
        )}

        {url && (
          <div className="mt-4">
            <iframe
              src={url}
              title="Robô de teste"
              className="h-[520px] w-full rounded-md border border-border bg-card"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            />
          </div>
        )}

        {eventos.length > 0 && (
          <div className="mt-4">
            <CardTitle className="mb-2 text-sm">Linha do tempo</CardTitle>
            <ul className="m-0 max-h-[240px] list-none overflow-auto rounded-md border border-border bg-muted/50 p-2">
              {eventos.map((e, i) => (
                <li key={i} className="flex items-center gap-2 py-0.5">
                  <StatusBadge estado={e.tipo === "checkout" ? "ok" : "neutro"}>{e.rotulo}</StatusBadge>
                  <Mono className="break-all">{e.detalhe}</Mono>
                </li>
              ))}
            </ul>
          </div>
        )}

        {veredito && (
          <Alert tom={veredito.ok ? "ok" : "erro"} papel="status" titulo={veredito.ok ? "Protocolo aprovado" : "Protocolo reprovado"} className="mt-4">
            {veredito.ok ? (
              <p className="m-0 text-sm">
                Checkout com o código, pixel e CAPI identificados. Isso não é uma venda e não confirma comissão.
              </p>
            ) : (
              <ul className="m-0 list-disc pl-5 text-sm">
                {veredito.motivos.map((m, i) => <li key={i}>{m}</li>)}
              </ul>
            )}
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
