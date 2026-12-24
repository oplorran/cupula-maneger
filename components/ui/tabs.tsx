"use client";

import { Tabs as TabsBase } from "@base-ui/react/tabs";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Abas. O sublinhado do item ativo é a borda inferior em tinta de seleção;
 * o rótulo ativo permanece na cor de texto, com peso 600.
 *
 * `TabsBase.Panel` mantém o painel no DOM quando montado, mas o Base UI só
 * exibe o ativo — bom para leitor de tela, que não atravessa aba escondida.
 */
export interface AbaItem {
  valor: string;
  rotulo: string;
  contador?: number;
}

export function Tabs({
  valorPadrao,
  valor,
  onValorChange,
  itens,
  children,
  rotulo,
}: {
  valorPadrao?: string;
  valor?: string;
  onValorChange?: (valor: string) => void;
  itens: AbaItem[];
  children?: React.ReactNode;
  rotulo: string;
}) {
  return (
    <TabsBase.Root
      defaultValue={valor === undefined ? valorPadrao : undefined}
      value={valor}
      onValueChange={onValorChange ? (proximo) => onValorChange(String(proximo)) : undefined}
    >
      <TabsBase.List
        aria-label={rotulo}
        className="mb-4 flex gap-1 overflow-x-auto border-b border-border"
      >
        {itens.map((i) => (
          <TabsBase.Tab
            key={i.valor}
            value={i.valor}
            className={cn(
              "-mb-px flex items-center gap-1.5 border-b-2 border-transparent px-3 py-2 text-sm whitespace-nowrap text-muted-foreground",
              "hover:text-foreground",
              "aria-selected:border-selected aria-selected:font-semibold aria-selected:text-foreground",
              "focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-[-2px]",
            )}
          >
            {i.rotulo}
            {typeof i.contador === "number" ? (
              <span className="rounded-[var(--radius-pill)] bg-muted px-1.5 text-xs tabular-nums">{i.contador}</span>
            ) : null}
          </TabsBase.Tab>
        ))}
      </TabsBase.List>
      {children}
    </TabsBase.Root>
  );
}

export function TabPanel({ valor, children }: { valor: string; children: React.ReactNode }) {
  return <TabsBase.Panel value={valor}>{children}</TabsBase.Panel>;
}
