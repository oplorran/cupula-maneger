import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Tons do Base Vega: fundo a 10% da própria cor (20% no escuro) e texto na cor
 * cheia. Fundo sólido do tom brigava com o texto em telas densas.
 */
const TONS: Record<string, string> = {
  neutro: "bg-muted text-muted-foreground",
  marca: "bg-primary/10 text-primary dark:bg-primary/20",
  ok: "bg-success/10 text-success dark:bg-success/20",
  aviso: "bg-warning/10 text-warning dark:bg-warning/20",
  erro: "bg-destructive/10 text-destructive dark:bg-destructive/20",
  info: "bg-info/10 text-info dark:bg-info/20",
};

/** Selo de identidade (não de estado): semântica livre, uso escasso. */
export function Badge({
  className,
  tom = "marca",
  ...props
}: React.ComponentPropsWithoutRef<"span"> & { tom?: keyof typeof TONS }) {
  return (
    <span
      data-slot="badge"
      className={cn(
        "inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-4xl border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        TONS[tom],
        className,
      )}
      {...props}
    />
  );
}
