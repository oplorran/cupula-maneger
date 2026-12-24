import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Pílula de paginação. `aria-current="page"` no atual (não classe), e `rel` nos
 * extremos para o navegador pré-carregar.
 *
 * Anterior/Próxima são desativados com `aria-disabled` + remoção do `href`, não
 * só com estilo: link sem href não é focável, então o foco não cai num item
 * inerte.
 */
export interface PaginacaoProps {
  paginaAtual: number;
  totalPaginas: number;
  /** preserva busca/filtro ao trocar de página */
  hrefPagina: (pagina: number) => string;
  rotulo?: string;
  className?: string;
}

export function Pagination({ paginaAtual, totalPaginas, hrefPagina, rotulo = "Paginação", className }: PaginacaoProps) {
  const temAnterior = paginaAtual > 1;
  const temProxima = paginaAtual < totalPaginas;

  const base =
    "inline-flex h-[var(--btn-height-sm)] min-w-[var(--btn-height-sm)] items-center justify-center rounded-sm border px-2 text-xs font-semibold no-underline";
  const ativo = "border-selected bg-selected text-selected-foreground";
  const inativo = "border-border bg-card text-foreground hover:bg-muted";
  const morto = "border-border bg-muted text-muted-foreground";

  return (
    <nav aria-label={rotulo} className={cn("flex items-center gap-1", className)}>
      <a
        href={temAnterior ? hrefPagina(paginaAtual - 1) : undefined}
        aria-disabled={!temAnterior || undefined}
        rel="prev"
        className={cn(base, temAnterior ? inativo : morto)}
      >
        Anterior
      </a>

      <span className="px-1 text-xs text-muted-foreground tabular-nums" aria-current="page">
        Página <strong className="text-foreground">{paginaAtual}</strong> de {totalPaginas}
      </span>

      <a
        href={temProxima ? hrefPagina(paginaAtual + 1) : undefined}
        aria-disabled={!temProxima || undefined}
        rel="next"
        className={cn(base, temProxima ? inativo : morto)}
      >
        Próxima
      </a>
    </nav>
  );
}
