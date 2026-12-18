"use client";

import { Dialog as DialogBase } from "@base-ui/react/dialog";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Diálogo modal sobre o primitivo do Base UI: foco preso, devolução do foco ao
 * gatilho, `Esc` fecha, `aria-modal`/`aria-labelledby` automáticos, scroll do
 * corpo travado.
 *
 * Escolha de cor do fundo por `--overlay` do tema: o mesmo véu que funciona no
 * claro fica leitoso no escuro.
 */
export interface DialogProps {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  titulo: string;
  descricao?: string;
  children: React.ReactNode;
  /** barra de ações no rodapé; o botão de fechar deve conviver aqui */
  acoes?: React.ReactNode;
  tamanho?: "sm" | "md" | "lg";
  fecharPeloVeu?: boolean;
}

const LARGURAS = { sm: "max-w-[380px]", md: "max-w-[520px]", lg: "max-w-[720px]" };

export function Dialog({
  aberto,
  onAbertoChange,
  titulo,
  descricao,
  children,
  acoes,
  tamanho = "md",
  fecharPeloVeu = true,
}: DialogProps) {
  const idTitulo = React.useId();
  const idDescricao = React.useId();

  return (
    <DialogBase.Root open={aberto} onOpenChange={onAbertoChange}>
      <DialogBase.Portal>
        <DialogBase.Backdrop
          className="fixed inset-0 z-[var(--z-modal)] bg-[var(--overlay)] backdrop-blur-[1px]"
          onClick={fecharPeloVeu ? () => onAbertoChange(false) : undefined}
        />
        <DialogBase.Popup
          aria-labelledby={idTitulo}
          aria-describedby={descricao ? idDescricao : undefined}
          className={cn(
            "fixed top-1/2 left-1/2 z-[var(--z-modal)] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2",
            "max-h-[85vh] overflow-y-auto rounded-[var(--radius)] border border-border bg-card p-5 shadow-[var(--shadow-3)]",
            LARGURAS[tamanho],
          )}
        >
          <div className="mb-3 flex items-start justify-between gap-3">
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
              className="-mt-1 -mr-1 grid size-7 shrink-0 place-items-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <span aria-hidden className="text-lg leading-none">
                ×
              </span>
            </DialogBase.Close>
          </div>

          {children}

          {acoes ? <div className="mt-4 flex flex-wrap justify-end gap-2">{acoes}</div> : null}
        </DialogBase.Popup>
      </DialogBase.Portal>
    </DialogBase.Root>
  );
}
