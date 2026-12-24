"use client";

import Link from "next/link";
import type { ReactNode } from "react";

export interface ItemNavegacao {
  href: string;
  label: string;
  /** item raiz: só marca quando o caminho é exatamente ele */
  exato?: boolean;
  /** ícone decorativo; o rótulo já nomeia o item */
  icone: ReactNode;
}

/** grupo de menu; a referência separa a navegação em blocos rotulados */
export interface GrupoNavegacao {
  rotulo: string;
  itens: ItemNavegacao[];
}

export function NavegacaoPainel({
  grupos,
  caminho,
  rotuloMenu,
  aoNavegar,
}: {
  grupos: GrupoNavegacao[];
  caminho: string;
  rotuloMenu: string;
  aoNavegar?: () => void;
}) {
  return (
    <nav aria-label={rotuloMenu} className="nav-menu">
      {grupos.map((g) => (
        <div className="nav-grupo" key={g.rotulo}>
          <p className="nav-grupo-rotulo">{g.rotulo}</p>
          {g.itens.map((m) => {
            const ativo = m.exato ? caminho === m.href : caminho === m.href || caminho.startsWith(`${m.href}/`);
            return (
              <Link
                key={m.href}
                href={m.href}
                className={ativo ? "menu-item ativo" : "menu-item"}
                aria-current={ativo ? "page" : undefined}
                onClick={aoNavegar}
              >
                <span aria-hidden className="menu-icone">
                  {m.icone}
                </span>
                <span className="menu-rotulo">{m.label}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
