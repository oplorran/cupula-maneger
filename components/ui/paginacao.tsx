"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Rodapé de paginação de tabela (Base Vega, espelha `datatable-transaction`).
 *
 * Contagem à esquerda em `aria-live` — quem usa leitor de tela ouve o recorte
 * mudar ao navegar, em vez de descobrir pelo conteúdo. Botões com rótulo
 * próprio e `aria-current` no número ativo.
 *
 * A paginação é do cliente: as listas já vêm inteiras do servidor (o teto é
 * `LIMIT` na consulta), paginar aqui evita uma ida ao banco por clique.
 */
export interface PaginacaoProps {
  total: number;
  pagina: number;
  porPagina: number;
  aoMudar: (pagina: number) => void;
  /** rótulo do registro: "vendas", "eventos" */
  substantivo: string;
  className?: string;
}

export function Paginacao({ total, pagina, porPagina, aoMudar, substantivo, className }: PaginacaoProps) {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const de = total === 0 ? 0 : (pagina - 1) * porPagina + 1;
  const ate = Math.min(pagina * porPagina, total);

  // janela de até 5 números, deslizando nas pontas para não sair do intervalo
  const inicio = Math.max(1, Math.min(pagina - 2, paginas - 4));
  const janela: number[] = [];
  for (let p = inicio; p <= Math.min(paginas, inicio + 4); p++) janela.push(p);

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 border-t border-border px-4 py-3 max-sm:flex-col",
        className,
      )}
    >
      <p className="m-0 text-sm whitespace-nowrap text-muted-foreground" aria-live="polite">
        {de}–{ate} de {total} {substantivo}
      </p>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => aoMudar(pagina - 1)}
          disabled={pagina <= 1}
          aria-label="Página anterior"
          className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-sm text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-50"
        >
          <ChevronLeft aria-hidden className="size-4" />
          Anterior
        </button>

        {janela.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => aoMudar(p)}
            aria-current={p === pagina ? "page" : undefined}
            aria-label={`Página ${p}`}
            className={cn(
              "grid size-8 place-items-center rounded-md text-sm tabular-nums transition-colors",
              p === pagina
                ? "bg-selected font-semibold text-selected-foreground"
                : "bg-muted text-foreground hover:bg-secondary",
            )}
          >
            {p}
          </button>
        ))}

        <button
          type="button"
          onClick={() => aoMudar(pagina + 1)}
          disabled={pagina >= paginas}
          aria-label="Próxima página"
          className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-sm text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-50"
        >
          Próxima
          <ChevronRight aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}

/**
 * Recorta a fatia da página e devolve o controle pronto.
 *
 * `porPagina` fica no hook: as telas não deveriam repetir o número, e a
 * paginação precisa de `pagina`/`aoMudar` de qualquer jeito.
 */
export function usePaginacao<T>(itens: T[], porPagina = 20, chave?: string) {
  const [estado, setEstado] = React.useState({ pagina: 1, chave });
  const pagina = estado.chave === chave ? estado.pagina : 1;
  const paginas = Math.max(1, Math.ceil(itens.length / porPagina));
  const paginaAtual = Math.min(pagina, paginas);

  const fatia = React.useMemo(
    () => itens.slice((paginaAtual - 1) * porPagina, paginaAtual * porPagina),
    [itens, paginaAtual, porPagina],
  );

  function aoMudar(proxima: number) {
    setEstado({ pagina: proxima, chave });
  }

  return { pagina: paginaAtual, aoMudar, fatia, total: itens.length, porPagina };
}
