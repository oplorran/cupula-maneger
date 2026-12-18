"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Envelope de campo: rótulo + dica + erro + controle, com a ligação ARIA feita
 * por `id` — nunca por posição.
 *
 * O controle recebe `aria-describedby` com dica e erro concatenados: erro não
 * substitui a dica, os dois podem coexistir. O erro é `role="alert"` para ser
 * anunciado no instante em que aparece.
 *
 * O `id` do controle é obrigatório e é a chave de tudo: sem ele o rótulo não
 * associa e o leitor de tela lê "campo de edição" sem nome.
 */
export interface FormFieldProps {
  label: string;
  htmlFor: string;
  hint?: string;
  erro?: string;
  obrigatorio?: boolean;
  /** recebe os atributos ARIA pelo `cloneElement` */
  children: React.ReactElement<Record<string, unknown>>;
  className?: string;
}

export function FormField({ label, htmlFor, hint, erro, obrigatorio, children, className }: FormFieldProps) {
  const idDica = hint ? `${htmlFor}-dica` : undefined;
  const idErro = erro ? `${htmlFor}-erro` : undefined;
  const descrito = [idDica, idErro].filter(Boolean).join(" ") || undefined;

  const controle = React.cloneElement(children, {
    id: htmlFor,
    "aria-describedby": descrito,
    "aria-invalid": erro ? true : undefined,
    "aria-required": obrigatorio || undefined,
    // `required` nativo só no controle, nunca no <label>
    required: obrigatorio || undefined,
    invalido: erro ? true : undefined,
  });

  return (
    <div data-slot="form-field" className={cn("mb-3", className)}>
      <label
        htmlFor={htmlFor}
        className="block text-sm font-semibold text-muted-foreground"
      >
        {label}
        {obrigatorio ? (
          <span className="text-destructive" aria-hidden>
            {" "}
            *
          </span>
        ) : null}
      </label>

      <div className="mt-1.5">{controle}</div>

      {hint ? (
        <p id={idDica} className="mt-1 text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}

      {erro ? (
        <p id={idErro} role="alert" className="mt-1 text-xs font-semibold text-destructive">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
