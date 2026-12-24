import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Cabeçalho de página. A ação fica oposta ao título e ABAIXO dele em tela
 * estreita, para não empurrar o título para fora da largura útil.
 */
export interface PageHeaderProps {
  titulo: string;
  descricao?: string;
  acao?: React.ReactNode;
  meta?: React.ReactNode;
  className?: string;
}

export function PageHeader({ titulo, descricao, acao, meta, className }: PageHeaderProps) {
  return (
    <header data-slot="page-header" className={cn("mb-4 flex flex-wrap items-start justify-between gap-4", className)}>
      <div className="min-w-0">
        <h1 className="text-3xl leading-tight font-bold tracking-[-0.02em]">{titulo}</h1>
        {descricao ? <p className="mt-1.5 text-sm text-muted-foreground">{descricao}</p> : null}
        {meta ? <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{meta}</div> : null}
      </div>
      {acao ? <div className="flex shrink-0 flex-wrap gap-2">{acao}</div> : null}
    </header>
  );
}
