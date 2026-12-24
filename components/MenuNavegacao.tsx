"use client";

import { Dialog as DialogBase } from "@base-ui/react/dialog";
import { X } from "lucide-react";

import { MarcaCupula } from "@/components/MarcaCupula";
import { NavegacaoPainel, type GrupoNavegacao } from "@/components/NavegacaoPainel";

export function MenuNavegacao({
  aberto,
  onAbertoChange,
  grupos,
  caminho,
  modulo,
  rotuloMenu,
}: {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  grupos: GrupoNavegacao[];
  caminho: string;
  modulo: string;
  rotuloMenu: string;
}) {
  return (
    <DialogBase.Root open={aberto} onOpenChange={onAbertoChange}>
      <DialogBase.Portal>
        <DialogBase.Backdrop className="menu-gaveta-veu" />
        <DialogBase.Popup className="menu-gaveta" id="menu-gaveta">
          <DialogBase.Title className="apenas-leitor">{rotuloMenu}</DialogBase.Title>
          <div className="menu-gaveta-topo">
            <div className="marca">
              <MarcaCupula variante="painel" subtitulo={`Manager · ${modulo}`} />
            </div>
            <DialogBase.Close className="menu-gaveta-fechar" aria-label="Fechar menu">
              <X aria-hidden />
            </DialogBase.Close>
          </div>
          <NavegacaoPainel
            grupos={grupos}
            caminho={caminho}
            rotuloMenu={rotuloMenu}
            aoNavegar={() => onAbertoChange(false)}
          />
        </DialogBase.Popup>
      </DialogBase.Portal>
    </DialogBase.Root>
  );
}
