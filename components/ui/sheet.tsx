"use client";

import { Dialog as DialogBase } from "@base-ui/react/dialog";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Gaveta lateral (formulário longo). Mesmo primitivo do `Dialog`, com ancoragem
 * à direita e largura por faixa.
 *
 * Em tela estreita ocupa 100%: formulário em 92% de 360px sobra 29px de sobra
 * inútil.
 */
export interface SheetProps {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  titulo: string;
  descricao?: string;
  children: React.ReactNode;
  acoes?: React.ReactNode;
  largura?: "sm" | "md" | "lg";
}

const LARGURAS = { sm: "sm:max-w-[360px]", md: "sm:max-w-[480px]", lg: "sm:max-w-[620px]" };

export function Sheet({ aberto, onAbertoChange, titulo, descricao, children, acoes, largura = "md" }: SheetProps) {
  const idTitulo = React.useId();
  const idDescricao = React.useId();

  return (
    <DialogBase.Root open={aberto} onOpenChange={onAbertoChange}>
      <DialogBase.Portal>
        <DialogBase.Backdrop
          className="fixed inset-0 z-[var(--z-drawer)] bg-[var(--overlay)]"
          onClick={() => onAbertoChange(false)}
        />
        <DialogBase.Popup
          aria-labelledby={idTitulo}
          aria-describedby={descricao ? idDescricao : undefined}
          className={cn(
            "fixed inset-y-0 right-0 z-[var(--z-drawer)] flex w-full flex-col border-l border-border bg-card",
            LARGURAS[largura],
          )}
        >
          <div className="flex items-start justify-between gap-3 border-b border-border p-4">
            <div>
              <DialogBase.Title id={idTitulo} className="text-base font-bold">
                {titulo}
              </DialogBase.Title>
              {descricao ? (
                <DialogBase.Description id={idDescricao} className="mt-0.5 text-sm text-muted-foreground">
                  {descricao}
                </DialogBase.Description>
              ) : null}
            </div>
            <DialogBase.Close
              aria-label="Fechar"
              className="grid size-7 shrink-0 place-items-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <span aria-hidden className="text-lg leading-none">
                ×
              </span>
            </DialogBase.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>

          {acoes ? (
            <div className="flex flex-wrap justify-end gap-2 border-t border-border bg-muted p-3">{acoes}</div>
          ) : null}
        </DialogBase.Popup>
      </DialogBase.Portal>
    </DialogBase.Root>
  );
}
