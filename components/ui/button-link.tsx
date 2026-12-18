import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Botão que se comporta como link (usa `next/link` por fora, via `render`).
 * Existe separado porque `<a>` não aceita `disabled` e o estilo de desativado
 * precisa de `aria-disabled` + par de cor, não de `opacity`.
 *
 * Sem dependência de primitivo: um `<Link>` estilizado resolve.
 */
export interface ButtonLinkProps extends React.ComponentPropsWithoutRef<"a"> {
  variante?: "primary" | "secondary" | "ghost" | "destructive";
  tamanho?: "xs" | "sm" | "md" | "lg";
  desativado?: boolean;
}

const TAMANHOS: Record<NonNullable<ButtonLinkProps["tamanho"]>, string> = {
  xs: "h-[var(--btn-height-xs)] px-2 text-xs",
  sm: "h-[var(--btn-height-sm)] px-2.5 text-xs",
  md: "h-[var(--btn-height-md)] px-[var(--btn-pad-x)]",
  lg: "h-[var(--btn-height-lg)] px-4",
};

const VARIANTES: Record<NonNullable<ButtonLinkProps["variante"]>, string> = {
  primary: "border-primary bg-primary text-primary-foreground hover:border-primary-hover hover:bg-primary-hover",
  secondary: "border-field-border bg-card text-foreground hover:bg-muted",
  ghost: "border-transparent bg-transparent text-foreground hover:bg-muted",
  destructive: "border-destructive-border bg-card text-destructive hover:bg-destructive-surface",
};

export function ButtonLink({
  className,
  variante = "secondary",
  tamanho = "md",
  desativado = false,
  ...props
}: ButtonLinkProps) {
  return (
    <a
      data-slot="button-link"
      aria-disabled={desativado || undefined}
      tabIndex={desativado ? -1 : undefined}
      className={cn(
        "inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-sm border text-sm font-semibold no-underline transition-colors outline-none",
        "focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1",
        TAMANHOS[tamanho],
        desativado ? "pointer-events-none border-border bg-disabled text-muted-foreground" : VARIANTES[variante],
        className,
      )}
      {...props}
    />
  );
}
