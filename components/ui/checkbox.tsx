"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Checkbox sobre `<input type="checkbox">` nativo, com indicador desenhado.
 *
 * Nativo porque o estado é `indeterminate`-capaz e o leitor de tela já conhece.
 * O indicador marca o "visto" com `✓` desenhado em CSS, então não depende de
 * fonte ou de asset.
 */
export interface CheckboxProps extends Omit<React.ComponentPropsWithoutRef<"input">, "type"> {
  rotulo: string;
  rotuloOculto?: boolean;
  descricao?: string;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { className, id, rotulo, rotuloOculto = false, descricao, disabled, ...props },
  ref,
) {
  const gerado = React.useId();
  const idFinal = id ?? gerado;
  const idDescricao = descricao ? `${idFinal}-desc` : undefined;

  return (
    <div className={cn("flex items-start gap-2", className)}>
      <span className="relative mt-0.5 inline-grid size-[16px] shrink-0 place-items-center">
        <input
          ref={ref}
          id={idFinal}
          type="checkbox"
          disabled={disabled}
          aria-describedby={idDescricao}
          className={cn(
            "peer size-[16px] cursor-pointer appearance-none rounded-[4px] border border-field-border bg-input",
            "checked:border-selected checked:bg-selected",
            "indeterminate:border-selected indeterminate:bg-selected",
            "focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1",
            "disabled:cursor-not-allowed disabled:bg-muted",
          )}
          {...props}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute hidden text-[11px] leading-none font-bold text-selected-foreground peer-checked:block peer-indeterminate:block"
        >
          ✓
        </span>
      </span>

      <div className="min-w-0">
        <label
          htmlFor={idFinal}
          className={cn("block text-sm", rotuloOculto ? "sr-only" : "cursor-pointer")}
        >
          {rotulo}
        </label>
        {descricao ? (
          <p id={idDescricao} className="mt-0.5 text-xs text-muted-foreground">
            {descricao}
          </p>
        ) : null}
      </div>
    </div>
  );
});
