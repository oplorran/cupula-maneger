import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Campo de texto.
 *
 * Base Vega: fundo transparente sobre o cartão, `h-9`, raio `md` e `shadow-xs`;
 * o foco é o `ring` de 3px, não um contorno externo. `invalido` troca a borda
 * por `destructive`.
 */
export interface InputProps extends React.ComponentPropsWithoutRef<"input"> {
  invalido?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, invalido = false, type = "text", ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      type={type}
      data-slot="input"
      aria-invalid={invalido || undefined}
      className={cn(
        "block h-9 w-full min-w-0 rounded-md border border-field-border bg-transparent px-2.5 py-1 text-base text-foreground shadow-xs md:text-sm",
        "placeholder:text-muted-foreground",
        "transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
        "read-only:bg-muted read-only:text-muted-foreground",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-50",
        invalido && "border-destructive ring-3 ring-destructive/20",
        className,
      )}
      {...props}
    />
  );
});
