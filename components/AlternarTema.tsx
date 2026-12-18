"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

const OPCOES = [
  { valor: "light", rotulo: "Tema claro", Icone: Sun },
  { valor: "dark", rotulo: "Tema escuro", Icone: Moon },
  { valor: "system", rotulo: "Seguir o sistema", Icone: Monitor },
] as const;

type Valor = (typeof OPCOES)[number]["valor"];

/**
 * Três estados, não dois: `system` precisa ser alcançável, senão quem escolheu
 * "seguir o sistema" não tem como voltar a essa opção pelo botão.
 *
 * É `radiogroup`, não três botões soltos: a escolha é única entre três. Padrão
 * WAI-ARIA de radio group implementado à mão, porque não há dependência de
 * primitivo para um grupo deste tamanho:
 *   - roving tabindex: só o marcado entra na ordem de tabulação (Tab sai do
 *     grupo inteiro, não passa por 3 botões);
 *   - setas ←/→ circulam, Home/End vão às pontas, e a seta já aplica o tema.
 */
export function AlternarTema({ className }: { className?: string }) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [montado, setMontado] = useState(false);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  // o tema real só é conhecido no cliente; antes disso o estado ativo pisca
  useEffect(() => setMontado(true), []);

  // No servidor `resolvedTheme` não existe; no cliente o `next-themes` já o
  // entrega antes do primeiro render. Derivar dos dois dava divergência de
  // hidratação (`aria-checked` e `tabIndex` trocados). Até montar, o valor é
  // fixo em "system" — igual nos dois lados — e o efeito corrige o resto.
  const atual: Valor = montado ? ((theme ?? resolvedTheme ?? "system") as Valor) : "system";
  const indiceAtual = Math.max(0, OPCOES.findIndex((o) => o.valor === atual));

  function irPara(indice: number) {
    const alvo = (indice + OPCOES.length) % OPCOES.length;
    setTheme(OPCOES[alvo].valor);
    refs.current[alvo]?.focus();
  }

  function aoTeclar(evento: React.KeyboardEvent, indice: number) {
    switch (evento.key) {
      case "ArrowRight":
      case "ArrowDown":
        evento.preventDefault();
        irPara(indice + 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        evento.preventDefault();
        irPara(indice - 1);
        break;
      case "Home":
        evento.preventDefault();
        irPara(0);
        break;
      case "End":
        evento.preventDefault();
        irPara(OPCOES.length - 1);
        break;
    }
  }

  return (
    <div
      role="radiogroup"
      aria-label="Tema da interface"
      data-slot="theme-toggle"
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md border border-border bg-card p-0.5",
        className,
      )}
    >
      {OPCOES.map(({ valor, rotulo, Icone }, indice) => {
        const ativo = valor === atual;
        return (
          <button
            key={valor}
            ref={(el) => {
              refs.current[indice] = el;
            }}
            type="button"
            role="radio"
            aria-checked={ativo}
            aria-label={rotulo}
            title={rotulo}
            // roving: só o marcado é alcançável por Tab
            tabIndex={indice === indiceAtual ? 0 : -1}
            onClick={() => setTheme(valor)}
            onKeyDown={(e) => aoTeclar(e, indice)}
            className={cn(
              // 32px de alvo: o mínimo confortável para ponteiro e toque
              "grid size-8 place-items-center rounded-sm text-muted-foreground transition-colors",
              "hover:bg-muted hover:text-foreground",
              "focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1",
              // cor + contorno: o estado não depende só de cor
              ativo && "bg-primary-soft text-primary-soft-foreground ring-1 ring-primary/55",
            )}
          >
            <Icone size={15} aria-hidden />
          </button>
        );
      })}
    </div>
  );
}
