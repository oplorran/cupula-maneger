import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Selo de ESTADO. Cinco valores fechados, porque estado não é livre: o
 * vocabulário tem de ser o mesmo em todas as telas.
 *
 * Cor nunca sozinha — `children` é obrigatório, então o texto sempre acompanha
 * (daltonismo) e o par de contraste é o de badge, já validado em AA.
 */
export type EstadoSelo = "neutro" | "ok" | "aviso" | "erro" | "info";

const ESTADOS: Record<EstadoSelo, string> = {
  neutro: "bg-muted text-muted-foreground",
  ok: "bg-success/10 text-success dark:bg-success/20",
  aviso: "bg-warning/10 text-warning dark:bg-warning/20",
  erro: "bg-destructive/10 text-destructive dark:bg-destructive/20",
  info: "bg-info/10 text-info dark:bg-info/20",
};

export interface StatusBadgeProps extends Omit<React.ComponentPropsWithoutRef<"span">, "children"> {
  estado: EstadoSelo;
  children: React.ReactNode;
  /** texto de explicação; vira `title` e `aria-description` */
  detalhe?: string;
  icone?: React.ReactNode;
}

export function StatusBadge({ estado, children, detalhe, icone, className, ...props }: StatusBadgeProps) {
  return (
    <span
      data-slot="status-badge"
      data-estado={estado}
      title={detalhe}
      aria-description={detalhe}
      className={cn(
        // raio 6px e altura 22px: a referência não usa pílula em selo de estado
        "inline-flex h-[22px] w-fit items-center gap-1 rounded-sm px-2 text-xs leading-none font-medium whitespace-nowrap",
        ESTADOS[estado],
        className,
      )}
      {...props}
    >
      {icone}
      {children}
    </span>
  );
}
