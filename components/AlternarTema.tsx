"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

const OPCOES = [
  { valor: "light", rotulo: "Tema claro", Icone: Sun },
  { valor: "dark", rotulo: "Tema escuro", Icone: Moon },
  { valor: "system", rotulo: "Seguir o sistema", Icone: Monitor },
] as const;

/**
 * Três estados, não dois: `system` precisa ser alcançável, senão o usuário que
 * escolheu "seguir o sistema" não tem como voltar a essa opção pelo botão.
 * O grupo é `radiogroup` porque é uma escolha única entre três, não três ações.
 */
export function AlternarTema({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const [montado, setMontado] = useState(false);

  // o tema real só é conhecido no cliente; antes disso o estado ativo pisca
  useEffect(() => setMontado(true), []);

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
      {OPCOES.map(({ valor, rotulo, Icone }) => {
        const ativo = montado && theme === valor;
        return (
          <button
            key={valor}
            type="button"
            role="radio"
            aria-checked={ativo}
            aria-label={rotulo}
            title={rotulo}
            onClick={() => setTheme(valor)}
            className={cn(
              "grid size-7 place-items-center rounded-sm text-muted-foreground transition-colors",
              "hover:bg-muted hover:text-foreground",
              "focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1",
              ativo && "bg-primary-soft text-primary-soft-foreground",
            )}
          >
            <Icone size={14} aria-hidden />
          </button>
        );
      })}
    </div>
  );
}
