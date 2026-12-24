"use client";

import { Radio as RadioBase } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupBase } from "@base-ui/react/radio-group";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Grupo de rádio sobre o primitivo do Base UI, que já entrega `radiogroup`,
 * roving tabindex, setas e `aria-checked`.
 *
 * O marcador é o ponto, que sobrevive a daltonismo e a tema. A borda e o ponto
 * da opção marcada usam a tinta de seleção.
 */
export interface RadioOpcao {
  valor: string;
  rotulo: string;
  descricao?: string;
  disabled?: boolean;
}

export interface RadioGroupProps {
  nome: string;
  valor?: string;
  valorPadrao?: string;
  onValorChange?: (valor: string) => void;
  opcoes: RadioOpcao[];
  /** rótulo do grupo, obrigatório: grupo sem nome não é anunciado */
  rotulo: string;
  orientacao?: "vertical" | "horizontal";
  className?: string;
}

export function RadioGroup({
  nome,
  valor,
  valorPadrao,
  onValorChange,
  opcoes,
  rotulo,
  orientacao = "vertical",
  className,
}: RadioGroupProps) {
  return (
    <RadioGroupBase
      aria-label={rotulo}
      name={nome}
      value={valor}
      defaultValue={valorPadrao}
      onValueChange={(v: unknown) => onValorChange?.(String(v))}
      className={cn("flex gap-2", orientacao === "vertical" ? "flex-col" : "flex-row flex-wrap", className)}
    >
      {opcoes.map((o) => {
        const id = `${nome}-${o.valor}`;
        const idRotulo = `${id}-rotulo`;
        return (
          <div key={o.valor} className="flex items-start gap-2">
            <RadioBase.Root
              id={id}
              value={o.valor}
              disabled={o.disabled}
              // `<label for>` não associa a `<span role="radio">`: o nome vai
              // por `aria-labelledby` apontando para o texto visível.
              aria-labelledby={idRotulo}
              className={cn(
                "relative mt-0.5 grid size-[16px] shrink-0 place-items-center rounded-full border border-field-border bg-input",
                "data-[checked]:border-selected",
                "focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1",
                "disabled:cursor-not-allowed disabled:bg-muted",
              )}
            >
              <RadioBase.Indicator className="block size-[8px] rounded-full bg-selected" />
            </RadioBase.Root>
            <div className="min-w-0">
              <span
                id={idRotulo}
                onClick={() => onValorChange?.(o.valor)}
                className="block cursor-pointer text-sm"
              >
                {o.rotulo}
              </span>
              {o.descricao ? <p className="text-xs text-muted-foreground">{o.descricao}</p> : null}
            </div>
          </div>
        );
      })}
    </RadioGroupBase>
  );
}
