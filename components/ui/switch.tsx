"use client";

import { Switch as SwitchBase } from "@base-ui/react/switch";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Interruptor de duas posições, sobre o `Switch` do Base UI (cuida de
 * `role="switch"`, `aria-checked`, teclado e clique no rótulo).
 *
 * Diferença em relação ao checkbox: aqui a mudança vale na hora, sem botão
 * "salvar". Quando a mudança só vale no submit, use `Checkbox`.
 */
export interface SwitchProps {
  id?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (marcado: boolean) => void;
  disabled?: boolean;
  /** rótulo visível; sem ele o interruptor fica sem nome acessível */
  rotulo: string;
  /** esconde o rótulo visualmente, mantendo-o para leitor de tela */
  rotuloOculto?: boolean;
  descricao?: string;
  className?: string;
}

export function Switch({
  id,
  checked,
  defaultChecked,
  onCheckedChange,
  disabled,
  rotulo,
  rotuloOculto = false,
  descricao,
  className,
}: SwitchProps) {
  const gerado = React.useId();
  const idFinal = id ?? gerado;
  const idRotulo = `${idFinal}-rotulo`;
  const idDescricao = descricao ? `${idFinal}-desc` : undefined;

  return (
    <div data-slot="switch" className={cn("flex items-start gap-2.5", className)}>
      <SwitchBase.Root
        id={idFinal}
        checked={checked}
        defaultChecked={defaultChecked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        // o primitivo renderiza um `<span role="switch">`: `<label for>` não
        // associa a elemento não-rotulável, então o nome vem por `aria-labelledby`.
        aria-labelledby={idRotulo}
        aria-describedby={idDescricao}
        className={cn(
          "relative mt-0.5 inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-[var(--radius-pill)] border border-field-border bg-muted",
          "transition-colors",
          "data-[checked]:border-selected data-[checked]:bg-selected",
          "focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1",
          "disabled:cursor-not-allowed disabled:opacity-60",
        )}
      >
        <SwitchBase.Thumb
          className={cn(
            "block size-[16px] translate-x-[2px] rounded-full bg-card shadow-[var(--shadow-1)] transition-transform",
            "data-[checked]:translate-x-[18px] data-[checked]:bg-selected-foreground",
          )}
        />
      </SwitchBase.Root>

      <div className="min-w-0">
        <span
          id={idRotulo}
          onClick={() => onCheckedChange && onCheckedChange(!checked)}
          className={cn("block text-sm font-semibold", rotuloOculto ? "sr-only" : "cursor-pointer")}
        >
          {rotulo}
        </span>
        {descricao ? (
          <p id={idDescricao} className="mt-0.5 text-xs text-muted-foreground">
            {descricao}
          </p>
        ) : null}
      </div>
    </div>
  );
}
