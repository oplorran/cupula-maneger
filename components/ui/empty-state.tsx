import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Vazio de tabela ou de página. Sempre com `titulo` E `descricao`: vazio que
 * não diz o que é nem o que fazer é reprovado.
 */
export interface EmptyStateProps {
  titulo: string;
  descricao: string;
  acao?: React.ReactNode;
  icone?: React.ReactNode;
  variante?: "tabela" | "pagina";
  className?: string;
}

export function EmptyState({ titulo, descricao, acao, icone, variante = "tabela", className }: EmptyStateProps) {
  return (
    <div
      data-slot="empty-state"
      className={cn(
        "flex flex-col items-center text-center",
        variante === "pagina" ? "px-6 py-12" : "px-4 py-8",
        className,
      )}
    >
      {icone ? <div className="mb-2 text-muted-foreground">{icone}</div> : null}
      <p className="text-sm font-semibold">{titulo}</p>
      <p className="mt-1 max-w-prose text-sm text-muted-foreground">{descricao}</p>
      {acao ? <div className="mt-3">{acao}</div> : null}
    </div>
  );
}
