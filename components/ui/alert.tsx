import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Aviso em bloco.
 *
 * Base Vega: raio `lg`, fundo a 10% do tom e texto na cor cheia. `papel` é
 * configurável porque o TOM não define a urgência: erro de submit é `alert`
 * (assertive), confirmação é `status` (polite), texto explicativo é `note` (sem
 * live region). Fixar `role="alert"` em tudo faz o leitor de tela anunciar
 * explicação estática como se fosse falha.
 */
const estilos = cva("grid w-full gap-1 rounded-lg border px-4 py-3 text-left text-sm", {
  variants: {
    tom: {
      neutro: "border-border bg-muted",
      info: "border-info/30 bg-info/10 text-info dark:bg-info/20",
      ok: "border-success/30 bg-success/10 text-success dark:bg-success/20",
      aviso: "border-warning/30 bg-warning/10 text-warning dark:bg-warning/20",
      erro: "border-destructive/30 bg-destructive/10 text-destructive dark:bg-destructive/20",
    },
  },
  defaultVariants: { tom: "neutro" },
});

const PAPEIS = {
  alert: { role: "alert", "aria-live": "assertive" as const },
  status: { role: "status", "aria-live": "polite" as const },
  note: { role: "note" },
};

export interface AlertProps
  extends Omit<React.ComponentPropsWithoutRef<"div">, "title">,
    VariantProps<typeof estilos> {
  titulo?: string;
  papel?: keyof typeof PAPEIS;
  acao?: React.ReactNode;
  onFechar?: () => void;
}

export function Alert({ className, tom = "neutro", papel = "note", titulo, acao, onFechar, children, ...props }: AlertProps) {
  return (
    <div data-slot="alert" data-tom={tom} className={cn(estilos({ tom }), className)} {...PAPEIS[papel]} {...props}>
      <div className="min-w-0 flex-1">
        {titulo ? <p className="mb-1 font-semibold">{titulo}</p> : null}
        <div className={cn(!titulo && "inline")}>{children}</div>
        {acao ? <div className="mt-2">{acao}</div> : null}
      </div>
      {onFechar ? (
        <button
          type="button"
          onClick={onFechar}
          aria-label="Fechar aviso"
          className="-mr-1 grid size-6 shrink-0 place-items-center rounded-sm text-current hover:bg-black/5 dark:hover:bg-white/10"
        >
          <span aria-hidden className="text-base leading-none">
            ×
          </span>
        </button>
      ) : null}
    </div>
  );
}
