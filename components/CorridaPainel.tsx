"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";

import { PlacarCorrida } from "@/components/PlacarCorrida";
import { Alert, Button, Progress, SectionCard } from "@/components/ui";
import { dinheiroCorrida, type PecaCorridaDados } from "@/lib/corrida-calculo";

const LARGURA_PNG = 1080;
const ALTURA_PNG = 1920;

function copiarEstilo(origem: Element, destino: Element) {
  const calculado = getComputedStyle(origem);
  const estilo = (destino as HTMLElement).style;
  for (let i = 0; i < calculado.length; i += 1) {
    const prop = calculado[i];
    estilo.setProperty(prop, calculado.getPropertyValue(prop), calculado.getPropertyPriority(prop));
  }
}

async function imagemEmbutida(src: string): Promise<string> {
  const resposta = await fetch(src);
  const blob = await resposta.blob();
  return await new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result));
    leitor.onerror = () => reject(leitor.error ?? new Error("falha ao ler a marca"));
    leitor.readAsDataURL(blob);
  });
}

async function baixarPlacar(no: HTMLElement, nomeArquivo: string) {
  if (document.fonts?.ready) await document.fonts.ready;
  const rect = no.getBoundingClientRect();
  const escala = LARGURA_PNG / rect.width;
  const clone = no.cloneNode(true) as HTMLElement;
  const origem = [no, ...no.querySelectorAll("*")];
  const destino = [clone, ...clone.querySelectorAll("*")];
  origem.forEach((el, i) => copiarEstilo(el, destino[i]));
  clone.style.width = `${rect.width}px`;
  clone.style.height = `${rect.height}px`;
  clone.style.margin = "0";
  clone.style.transform = "none";
  clone.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");

  const imagensOrigem = [...no.querySelectorAll("img")];
  const imagensClone = [...clone.querySelectorAll("img")];
  await Promise.all(
    imagensOrigem.map(async (img, i) => {
      imagensClone[i].src = await imagemEmbutida(img.currentSrc || img.src);
    }),
  );

  const xhtml = new XMLSerializer().serializeToString(clone);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${LARGURA_PNG}" height="${ALTURA_PNG}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="transform:scale(${escala});transform-origin:top left;width:${rect.width}px;height:${rect.height}px">${xhtml}</div></foreignObject></svg>`;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const img = new Image();
  img.decoding = "sync";
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("falha ao montar a imagem"));
    img.src = url;
  });
  const canvas = document.createElement("canvas");
  canvas.width = LARGURA_PNG;
  canvas.height = ALTURA_PNG;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas indisponível");
  ctx.fillStyle = "#f3f6f5";
  ctx.fillRect(0, 0, LARGURA_PNG, ALTURA_PNG);
  ctx.drawImage(img, 0, 0, LARGURA_PNG, ALTURA_PNG);
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!png) throw new Error("png indisponível");
  const href = URL.createObjectURL(png);
  const a = document.createElement("a");
  a.href = href;
  a.download = nomeArquivo;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export function CorridaPainel({
  dados,
  progresso,
}: {
  dados: PecaCorridaDados;
  progresso: number;
}) {
  const captura = useRef<HTMLDivElement>(null);
  const [aberto, setAberto] = useState(false);
  const [baixando, setBaixando] = useState(false);
  const [erro, setErro] = useState("");
  const arquivo = `corrida-${dados.mes.chave}.png`;
  const lider = dados.lider;

  async function onBaixar() {
    const no = captura.current?.querySelector("[data-slot=placar-corrida]") as HTMLElement | null;
    if (!no) return;
    setBaixando(true);
    setErro("");
    try {
      await baixarPlacar(no, arquivo);
    } catch {
      setErro("Não foi possível gerar a imagem. Use o modo de captura e o print da tela.");
    } finally {
      setBaixando(false);
    }
  }

  return (
    <>
      <SectionCard
        titulo="Peça do post"
        descricao="Prévia 9:16 para o Instagram. O arquivo baixado sai em 1080×1920."
      >
        <div className="grid gap-6 lg:grid-cols-[270px_minmax(0,1fr)] lg:items-start">
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">Peça · 1080×1920</p>
            <div className="peca-corrida-miniatura rounded-xl ring-1 ring-foreground/10">
              <PlacarCorrida dados={dados} />
            </div>
          </div>

          <div className="grid gap-4">
            <div>
              <p className="mb-2 text-sm font-medium">Progresso da meta</p>
              <Progress
                valor={progresso}
                papel="progressbar"
                rotulo={`${Math.round(progresso)}% da meta`}
              />
              <p className="mt-2 mb-0 text-sm text-muted-foreground">
                {Math.round(progresso)}% · R$ 50 mil Ray-Ban · R$ 100 mil MacBook
                {lider ? ` · líder ${lider.nomePublico} com ${dinheiroCorrida(lider.comissao)}` : ""}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="button" variante="primary" onClick={() => setAberto(true)}>
                Preparar post
              </Button>
              <Button type="button" variante="secondary" onClick={onBaixar} carregando={baixando}>
                Baixar imagem
              </Button>
            </div>

            {erro ? (
              <Alert tom="erro" papel="alert">
                {erro}
              </Alert>
            ) : null}

            <p className="m-0 text-sm text-muted-foreground">
              O post usa o nome público de cada afiliado. E-mail não entra na peça.
            </p>
          </div>
        </div>
      </SectionCard>

      <div ref={captura} className="peca-corrida-captura" aria-hidden>
        <PlacarCorrida dados={dados} />
      </div>

      {aberto
        ? createPortal(
            <div className="fixed inset-0 z-[80] overflow-auto bg-background p-4">
              <div className="mb-4 flex flex-wrap gap-2">
                <Button type="button" variante="secondary" onClick={() => setAberto(false)}>
                  Voltar ao painel
                </Button>
                <Button type="button" variante="primary" onClick={onBaixar} carregando={baixando}>
                  Baixar imagem
                </Button>
              </div>
              {erro ? (
                <Alert tom="erro" papel="alert" className="mb-4">
                  {erro}
                </Alert>
              ) : null}
              <div className="mx-auto w-fit">
                <PlacarCorrida dados={dados} />
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
