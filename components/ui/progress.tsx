import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Barra de proporção. Decorativa por padrão; quando o valor carrega
 * significado (taxa de entrega da CAPI, progresso de meta) use
 * `papel="progressbar"` para expor `aria-valuenow` ao leitor de tela.
 */
export interface ProgressProps extends React.ComponentPropsWithoutRef<"div"> {
  /** 0 a 100; fora da faixa é grampeado */
  valor: number;
  tom?: "marca" | "ok" | "aviso" | "erro";
  papel?: "decorativo" | "progressbar";
  rotulo?: string;
}

const TRILHA_TOM = {
  marca: "bg-primary",
  ok: "bg-success",
  aviso: "bg-warning",
  erro: "bg-destructive",
};

export function Progress({ valor, tom = "marca", papel = "decorativo", rotulo, className, ...props }: ProgressProps) {
  const grampeado = Math.min(100, Math.max(0, Number.isFinite(valor) ? valor : 0));
  return (
    <div
      data-slot="progress"
      role={papel === "progressbar" ? "progressbar" : undefined}
      aria-valuenow={papel === "progressbar" ? Math.round(grampeado) : undefined}
      aria-valuemin={papel === "progressbar" ? 0 : undefined}
      aria-valuemax={papel === "progressbar" ? 100 : undefined}
      aria-label={papel === "progressbar" ? rotulo : undefined}
      aria-hidden={papel === "decorativo" ? true : undefined}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}
      {...props}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none", TRILHA_TOM[tom])}
        style={{ width: `${grampeado}%` }}
      />
    </div>
  );
}
