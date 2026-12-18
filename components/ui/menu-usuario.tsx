"use client";

import { Menu as MenuBase } from "@base-ui/react/menu";
import { LogOut, MonitorCog } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Menu de conta no rodapé da sidebar (Base Vega).
 *
 * Substitui o botão "Sair" solto: o rodapé passa a ser identidade + conta, e
 * ações de sessão ficam atrás de um clique, fora do caminho do menu de trabalho.
 * `Menu` do Base UI entrega `menuitem`, foco no primeiro item, setas e `Esc`.
 */
function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

export function MenuUsuario({
  nome,
  papel,
  aoSair,
}: {
  nome: string;
  papel: string;
  aoSair: () => void;
}) {
  return (
    <MenuBase.Root>
      <MenuBase.Trigger
        aria-label={`Conta de ${nome}`}
        className={cn(
          "flex w-full items-center gap-2 rounded-md p-1 text-left outline-none",
          "hover:bg-[var(--shell-item-bg-hover)] focus-visible:ring-2 focus-visible:ring-[var(--sidebar-ring)]",
          "data-[popup-open]:bg-[var(--shell-item-bg-hover)]",
        )}
      >
        <span
          aria-hidden
          className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium text-muted-foreground"
        >
          {iniciais(nome)}
        </span>
        <span className="menu-conta-texto min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-[var(--sidebar-foreground)]">{nome}</span>
          <span className="block truncate text-xs text-[var(--sidebar-muted)]">{papel}</span>
        </span>
      </MenuBase.Trigger>

      <MenuBase.Portal>
        <MenuBase.Positioner sideOffset={6} align="start" className="z-[var(--z-popover)]">
          <MenuBase.Popup className="min-w-[200px] rounded-md bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10">
            <div className="border-b border-border px-2 pb-2 pt-1">
              <p className="m-0 truncate text-sm font-medium">{nome}</p>
              <p className="m-0 truncate text-xs text-muted-foreground">{papel}</p>
            </div>
            <MenuBase.Item
              onClick={aoSair}
              className="mt-1 flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-muted"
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

export { MonitorCog };
