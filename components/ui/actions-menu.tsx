"use client";

import { Menu as MenuBase } from "@base-ui/react/menu";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Menu de ações contextuais (o "⋯" da linha de tabela).
 *
 * `Menu` do Base UI entrega papéis `menu`/`menuitem`, foco no primeiro item ao
 * abrir, setas, `Esc` e devolução do foco — tudo o que um `<div>` com
 * `onClick` não dá.
 *
 * `render` no gatilho porque compartilhamos o estilo do botão sem duplicar JSX.
 */
export interface ItemMenu {
  rotulo: string;
  onSelect: () => void;
  icone?: React.ReactNode;
  perigo?: boolean;
  desativado?: boolean;
}

export function ActionsMenu({
  rotulo,
  itens,
  alinhamento = "end",
}: {
  /** nome acessível do gatilho — "Ações" genérico demais em tabela longa */
  rotulo: string;
  itens: ItemMenu[];
  alinhamento?: "start" | "end";
}) {
  return (
    <MenuBase.Root>
      <MenuBase.Trigger
        aria-label={rotulo}
        className={cn(
          "grid size-7 place-items-center rounded-md border border-border bg-background text-muted-foreground",
          "shadow-xs transition-colors",
          "hover:bg-muted hover:text-foreground",
          "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          "data-[popup-open]:bg-muted data-[popup-open]:text-foreground",
        )}
      >
        <span aria-hidden className="text-base leading-none">
          ⋯
        </span>
      </MenuBase.Trigger>

      <MenuBase.Portal>
        <MenuBase.Positioner sideOffset={4} align={alinhamento} className="z-[var(--z-popover)]">
          <MenuBase.Popup className="min-w-[180px] rounded-md bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10">
            {itens.map((item) => (
              <MenuBase.Item
                key={item.rotulo}
                onClick={item.onSelect}
                disabled={item.desativado}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none",
                  "data-[highlighted]:bg-muted",
                  "data-[disabled]:cursor-not-allowed data-[disabled]:text-muted-foreground",
                  item.perigo && "text-destructive",
                )}
              >
                {item.icone}
                {item.rotulo}
              </MenuBase.Item>
            ))}
          </MenuBase.Popup>
        </MenuBase.Positioner>
      </MenuBase.Portal>
    </MenuBase.Root>
  );
}
