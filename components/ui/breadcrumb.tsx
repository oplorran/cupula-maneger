import { ChevronRight } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Trilha de navegação (Base Vega).
 *
 * O último item é a página atual: `aria-current="page"` e sem link, porque
 * recarregar o que já está aberto não leva a lugar nenhum. Os separadores são
 * `aria-hidden` — leitor de tela anuncia a trilha pelo texto, não por "chevron".
 *
 * Fica fora do `PageHeader` de propósito: o cabeçalho é do conteúdo, a trilha é
 * da navegação.
 */
export interface Crumb {
  rotulo: string;
  href?: string;
}

export function Breadcrumb({ itens, className }: { itens: Crumb[]; className?: string }) {
  return (
    <nav aria-label="Trilha de navegação" data-slot="breadcrumb" className={className}>
      <ol className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0 text-sm text-foreground/70">
        {itens.map((c, i) => {
          const ultimo = i === itens.length - 1;
          return (
            <li key={`${c.rotulo}-${i}`} className="inline-flex items-center gap-1.5">
              {ultimo || !c.href ? (
                <span
                  role="link"
                  aria-disabled="true"
                  aria-current={ultimo ? "page" : undefined}
                  className="font-normal text-foreground"
                >
                  {c.rotulo}
                </span>
              ) : (
                <Link href={c.href} className="transition-colors hover:text-foreground">
                  {c.rotulo}
                </Link>
              )}
              {ultimo ? null : (
                <span role="presentation" aria-hidden="true" className="text-muted-foreground">
                  <ChevronRight className="size-3.5" />
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
