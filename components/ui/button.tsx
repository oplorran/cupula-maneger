"use client";

import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Botão do sistema.
 *
 * Base Vega: borda transparente (quem desenha o contorno é o fundo), raio `md`,
 * `font-medium` e `shadow-xs`; pressionar desloca 1px. Variantes de cor são
 * chapadas — a leitura de ação vem do preenchimento, não de uma borda.
 *
 * Dois invariantes que não podem regredir:
 * 1. `carregando` e `disabled` NÃO usam `opacity`: trocam fundo, borda e cor por
 *    token. Opacidade global derrubava o contraste do texto sobre o fundo.
 * 2. `carregando` também aplica `disabled` de verdade, senão o formulário aceita
 *    um segundo envio enquanto o primeiro está em curso.
 *
 * Medida vem de `--btn-height-*`, nunca de padding vertical, para xs/sm/md/lg
 * ficarem alinhados na mesma régua.
 */
const variantes = cva(
  [
    "inline-flex shrink-0 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-transparent",
    "text-sm font-medium no-underline",
    "shadow-xs transition-all outline-none",
    "active:not-aria-[haspopup]:translate-y-px",
    "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
  ].join(" "),
  {
    variants: {
      variante: {
        primary: "bg-primary text-primary-foreground hover:bg-primary-hover",
        secondary: "border-border bg-background text-foreground hover:bg-muted",
        ghost: "bg-transparent text-foreground hover:bg-muted",
        destructive: "bg-destructive/10 text-destructive hover:bg-destructive/20",
        selected: "border-selected bg-selected text-selected-foreground hover:bg-selected",
      },
      tamanho: {
        xs: "h-[var(--btn-height-xs)] px-2 text-xs",
        sm: "h-[var(--btn-height-sm)] px-2.5 text-xs",
        md: "h-[var(--btn-height-md)] px-[var(--btn-pad-x)]",
        lg: "h-[var(--btn-height-lg)] px-4",
      },
      larguraTotal: { true: "w-full", false: "" },
    },
    defaultVariants: { variante: "secondary", tamanho: "md", larguraTotal: false },
  },
);

export interface ButtonProps
  extends Omit<React.ComponentPropsWithoutRef<"button">, "disabled">,
    VariantProps<typeof variantes> {
  carregando?: boolean;
  disabled?: boolean;
  /** ícone à esquerda, 16px, sempre `aria-hidden` no chamador */
  iconeEsq?: React.ReactNode;
  iconeDir?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variante, tamanho, larguraTotal, carregando = false, disabled = false, iconeEsq, iconeDir, children, type = "button", ...props },
  ref,
) {
  const travado = disabled || carregando;

  return (
    <button
      ref={ref}
      type={type}
      data-slot="button"
      data-variante={variante ?? "secondary"}
      disabled={travado}
      aria-busy={carregando || undefined}
      className={cn(
        variantes({ variante, tamanho, larguraTotal }),
        // escolha persistente: azul de seleção, distinto do CTA primário
        "aria-pressed:border-selected aria-pressed:bg-selected aria-pressed:text-selected-foreground aria-pressed:hover:bg-selected",
        travado &&
          // par explícito de desativado; sem `opacity`. Vence também a tinta de seleção.
          "cursor-not-allowed border-border bg-disabled text-muted-foreground shadow-none hover:border-border hover:bg-disabled aria-pressed:border-border aria-pressed:bg-disabled aria-pressed:text-muted-foreground",
        carregando && "cursor-progress",
        // spinner: currentColor acompanha o par de cor, então nunca "some"
        carregando &&
          "before:size-[13px] before:animate-[girar_.7s_linear_infinite] before:rounded-full before:border-2 before:border-current before:border-r-transparent motion-reduce:before:animate-none",
        className,
      )}
      {...props}
    >
      {iconeEsq}
      {children}
      {iconeDir}
    </button>
  );
});

export { variantes as buttonVariants };
