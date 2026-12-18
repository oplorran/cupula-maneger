import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Select nativo, deliberadamente.
 *
 * O `Select` do Base UI custa ~30 KB e um popup em portal; o painel tem <select>
 * simples (status, funil, idioma) e o nativo traz de graça teclado, leitor de
 * tela, tipo-ahead e o picker do sistema no celular. Popup customizado fica
 * para quando existir combobox com busca.
 *
 * A seta é desenhada com `background-image` de borda em máscara, para seguir a
 * cor do texto nos dois temas sem asset.
 */
export interface SelectProps extends React.ComponentPropsWithoutRef<"select"> {
  invalido?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, invalido = false, children, ...props },
  ref,
) {
  return (
    <select
      ref={ref}
      data-slot="select"
      aria-invalid={invalido || undefined}
      className={cn(
        "block min-h-[38px] w-full appearance-none rounded-sm border border-field-border bg-input px-2 pr-8 text-sm text-foreground",
        "focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
        "disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground",
        invalido && "border-destructive",
        className,
      )}
      style={{
        backgroundImage:
          "linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%)",
        backgroundPosition: "calc(100% - 15px) calc(50% + 1px), calc(100% - 10px) calc(50% + 1px)",
        backgroundSize: "5px 5px, 5px 5px",
        backgroundRepeat: "no-repeat",
      }}
      {...props}
    >
      {children}
    </select>
  );
});
