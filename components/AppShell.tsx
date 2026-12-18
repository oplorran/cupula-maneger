"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Globe,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Radio,
  Tags,
  Users,
} from "lucide-react";

import { AlternarTema } from "@/components/AlternarTema";
import { MenuUsuario } from "@/components/ui/menu-usuario";

export interface ItemNavegacao {
  href: string;
  label: string;
  /** item raiz: só marca quando o caminho é exatamente ele */
  exato?: boolean;
  /** ícone decorativo; o rótulo já nomeia o item */
  icone: React.ReactNode;
}

export interface AppShellProps {
  children: React.ReactNode;
  itens: ItemNavegacao[];
  /** rótulo do módulo, abaixo da marca */
  modulo: string;
  rotuloMenu: string;
  /** endpoint de logout do módulo */
  rotaLogout: string;
  /** rota de login para onde voltar */
  rotaLogin: string;
  /** linha extra no rodapé (nome do afiliado, por exemplo) */
  identificacao?: string;
  /** nome de exibição na conta do rodapé */
  usuario: string;
  /** papel mostrado abaixo do nome */
  papelUsuario: string;
}

/**
 * Shell única dos dois painéis.
 *
 * As shells eram duplicadas: 130 linhas em que a única diferença real era a
 * lista do menu e o endpoint de logout. Cada correção (skip link, `aria-current`,
 * normalização de barra) precisava ser feita duas vezes e uma delas sempre ficava
 * para trás.
 *
 * `trailingSlash: true` faz o `usePathname` devolver `/admin/funis/`. Sem
 * normalizar a barra final o item ativo nunca casa e a navegação inteira perde o
 * `aria-current` — falha silenciosa, sem sintoma visual.
 */
function normalizar(caminho: string) {
  return caminho.length > 1 ? caminho.replace(/\/+$/, "") : caminho;
}

export function AppShell({
  children,
  itens,
  modulo,
  rotuloMenu,
  rotaLogout,
  rotaLogin,
  identificacao,
  usuario,
  papelUsuario,
}: AppShellProps) {
  const caminho = normalizar(usePathname() || "");
  const router = useRouter();

  async function sair() {
    await fetch(rotaLogout, { method: "POST" });
    router.push(rotaLogin);
    router.refresh();
  }

  return (
    <div className="shell">
      {/* a sidebar vem antes do conteúdo em toda página: sem o skip link, quem
          usa teclado atravessa o menu inteiro para chegar ao `<main>` */}
      <a href="#conteudo" className="pular-para-conteudo">
        Pular para o conteúdo
      </a>

      <aside className="sidebar" aria-label="Barra lateral">
        <div className="marca">
          Cúpula Manager
          <small>{modulo}</small>
        </div>

        <nav aria-label={rotuloMenu} className="nav-menu">
          {itens.map((m) => {
            const ativo = m.exato ? caminho === m.href : caminho === m.href || caminho.startsWith(`${m.href}/`);
            return (
              <Link
                key={m.href}
                href={m.href}
                className={ativo ? "menu-item ativo" : "menu-item"}
                // estado do item ativo não depende só de cor
                aria-current={ativo ? "page" : undefined}
              >
                <span aria-hidden className="menu-icone">
                  {m.icone}
                </span>
                <span className="menu-rotulo">{m.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="rodape">
          <AlternarTema />
          <MenuUsuario nome={usuario} papel={papelUsuario} aoSair={sair} />
        </div>
      </aside>

      <main className="conteudo" id="conteudo">
        {children}
      </main>
    </div>
  );
}

/* ícones por rota: o menu é montado nos wrappers, mas o mapa fica aqui para
   manter um único vocabulário visual entre admin e afiliado */
export const ICONES = {
  visaoGeral: <LayoutDashboard />,
  funis: <GitBranch />,
  afiliados: <Users />,
  vendas: <BarChart3 />,
  eventos: <Radio />,
  dominios: <Globe />,
  pixels: <Tags />,
};
