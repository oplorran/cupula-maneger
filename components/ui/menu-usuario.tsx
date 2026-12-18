"use client";

import { Menu as MenuBase } from "@base-ui/react/menu";
import { LogOut } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Dropdown de conta do header (Base Vega, espelha `ProfileDropdown`).
 *
 * No header o gatilho é só o avatar: nome e e-mail ficam dentro do popup, onde
 * há espaço. `Menu` do Base UI entrega `menuitem`, foco no primeiro item, setas
 * e `Esc` com devolução de foco.
 */
function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

export function MenuUsuario({ nome, papel, aoSair }: { nome: string; papel: string; aoSair: () => void }) {
  const iniciaisNome = iniciais(nome);

  return (
    <MenuBase.Root>
      <MenuBase.Trigger
        aria-label={`Conta de ${nome}`}
        className={cn(
          "relative grid size-9 place-items-center rounded-full outline-none",
          "focus-visible:ring-3 focus-visible:ring-ring/50",
        )}
      >
        <span
          aria-hidden
          className="grid size-8 place-items-center rounded-full bg-muted text-xs font-medium text-muted-foreground"
        >
          {iniciaisNome}
        </span>
        {/* ponto de presença, como no template */}
        <span aria-hidden className="absolute right-0 bottom-0 block size-2 rounded-full bg-success ring-2 ring-card" />
      </MenuBase.Trigger>

      <MenuBase.Portal>
        <MenuBase.Positioner sideOffset={8} align="end" className="z-[var(--z-popover)]">
          <MenuBase.Popup className="w-60 rounded-md bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10">
            <div className="flex items-center gap-3 px-2 py-2.5">
              <span
                aria-hidden
                className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-sm font-medium text-muted-foreground"
              >
                {iniciaisNome}
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-semibold text-foreground">{nome}</span>
                <span className="truncate text-xs text-muted-foreground">{papel}</span>
              </div>
            </div>

            <div className="my-1 h-px bg-border" />

            <MenuBase.Item
              onClick={aoSair}
              className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-muted"
            >
              <LogOut aria-hidden className="size-4" />
              Sair da conta
            </MenuBase.Item>
          </MenuBase.Popup>
        </MenuBase.Positioner>
      </MenuBase.Portal>
    </MenuBase.Root>
  );
}
