"use client";

import { Tooltip as TooltipBase } from "@base-ui/react/tooltip";
import * as React from "react";

/**
 * Dica curta. `Title` nativo serve para a maioria dos casos; este existe quando
 * a dica precisa de formatação ou deve aparecer no toque.
 *
 * O gatilho recebe `aria-describedby` pelo primitivo, então o conteúdo da dica
 * é lido, não só visto.
 */
export function Tooltip({
  conteudo,
  children,
  lado = "top",
}: {
  conteudo: React.ReactNode;
  children: React.ReactElement;
  lado?: "top" | "bottom" | "left" | "right";
}) {
  return (
    <TooltipBase.Root>
      <TooltipBase.Trigger render={children} />
      <TooltipBase.Portal>
        <TooltipBase.Positioner side={lado} sideOffset={6}>
          <TooltipBase.Popup className="z-[var(--z-tooltip)] max-w-[260px] rounded-sm border border-border bg-foreground px-2 py-1 text-xs text-background shadow-[var(--shadow-2)]">
            {conteudo}
          </TooltipBase.Popup>
        </TooltipBase.Positioner>
      </TooltipBase.Portal>
    </TooltipBase.Root>
  );
}

export const TooltipProvider = TooltipBase.Provider;
