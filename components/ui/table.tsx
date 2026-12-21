import * as React from "react";

import { cn } from "@/lib/utils";

/** Tabela densa com rolagem horizontal acessível por teclado. */
export function TableWrap({ className, ...props }: React.ComponentPropsWithoutRef<"div">) {
  return (
    <div
      data-slot="table-wrap"
      // `tabIndex` porque região com rolagem precisa ser alcançável por teclado
      tabIndex={0}
      role="region"
      aria-label="Tabela com rolagem horizontal"
      className={cn("w-full overflow-x-auto", className)}
      {...props}
    />
  );
}

export function Table({ className, ...props }: React.ComponentPropsWithoutRef<"table">) {
  return <table data-slot="table" className={cn("w-full border-collapse text-sm", className)} {...props} />;
}

export function THead({ className, ...props }: React.ComponentPropsWithoutRef<"thead">) {
  return (
    <thead
      data-slot="thead"
      className={cn("[&_tr]:border-b [&_tr]:bg-muted/50 [&_tr:hover]:bg-muted/50", className)}
      {...props}
    />
  );
}

export function TBody({ className, ...props }: React.ComponentPropsWithoutRef<"tbody">) {
  return <tbody data-slot="tbody" className={cn("[&_tr:last-child]:border-0", className)} {...props} />;
}

export function Tr({ className, ...props }: React.ComponentPropsWithoutRef<"tr">) {
  return (
    <tr
      data-slot="tr"
      className={cn("border-b border-border transition-colors hover:bg-muted/50", className)}
      {...props}
    />
  );
}

/**
 * Cabeçalho de coluna no molde da referência: `h-14`, 14px, peso 500, texto
 * mudo, primeira célula recuada. `scope="col"` mantém a leitura por leitor de
 * tela.
 */
export function Th({ className, ...props }: React.ComponentPropsWithoutRef<"th">) {
  return (
    <th
      data-slot="th"
      scope="col"
      className={cn(
        "h-14 px-2 text-left text-sm font-medium whitespace-nowrap text-muted-foreground first:pl-4",
        className,
      )}
      {...props}
    />
  );
}

export function Td({ className, ...props }: React.ComponentPropsWithoutRef<"td">) {
  return (
    <td data-slot="td" className={cn("px-2 py-2 align-middle first:pl-4", className)} {...props} />
  );
}

/** Célula de vazio: ocupa a tabela inteira e diz o que fazer, não só "nada". */
export function TdVazio({ colunas, children }: { colunas: number; children: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={colunas} className="px-2 py-6 text-center text-sm text-muted-foreground">
        {children}
      </td>
    </tr>
  );
}

/** Identificador técnico: id, URL, host, event_id. Não usar em rótulo de negócio. */
export function Mono({ className, ...props }: React.ComponentPropsWithoutRef<"span">) {
  return (
    <span data-slot="mono" className={cn("font-mono text-xs", className)} {...props} />
  );
}
