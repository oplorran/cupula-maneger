import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Linha de campos lado a lado; vira coluna única em 560px, onde lado a lado
 * espremeria o rótulo abaixo do mínimo legível.
 */
export function FieldRow({
  className,
  colunas = 2,
  ...props
}: React.ComponentPropsWithoutRef<"div"> & { colunas?: 2 | 3 }) {
  return (
    <div
      data-slot="field-row"
      className={cn("flex flex-wrap items-end gap-3", colunas === 3 && "lg:[&>*]:min-w-[30%]", className)}
      {...props}
    />
  );
}
