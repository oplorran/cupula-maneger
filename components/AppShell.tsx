"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  ChevronRight,
  FlaskConical,
  GitBranch,
  Globe,
  LayoutDashboard,
  Menu,
  Medal,
  Radio,
  Tags,
  Trophy,
  UserCog,
  Users,
} from "lucide-react";

import { AlternarTema } from "@/components/AlternarTema";
import { MarcaCupula } from "@/components/MarcaCupula";
import { MenuNavegacao } from "@/components/MenuNavegacao";
import { NavegacaoPainel, type GrupoNavegacao } from "@/components/NavegacaoPainel";
import { MenuUsuario } from "@/components/ui/menu-usuario";
import { useUltimoDegrau } from "@/components/ui/trilha-contexto";

export type { GrupoNavegacao, ItemNavegacao } from "@/components/NavegacaoPainel";

export interface AppShellProps {
  children: React.ReactNode;
  grupos: GrupoNavegacao[];
  /** rótulo do módulo, abaixo da marca */
  modulo: string;
  rotuloMenu: string;
  /** endpoint de logout do módulo */
  rotaLogout: string;
  /** rota de login para onde voltar */
  rotaLogin: string;
  /** nome de exibição na conta */
  usuario: string;
  /** identificação secundária mostrada na conta (e-mail) */
  papelUsuario: string;
  /** trilha do topo; cada item é (rótulo, href opcional) */
  trilha: { rotulo: string; href?: string }[];
}

/**
 * Shell única dos dois painéis.
 *
 * Estrutura copiada do template de referência (`admincn-v1.0.0`):
 * coluna com sidebar fixa e, ao lado, header fixo + `<main>` centralizado.
 * O header concentra trilha, tema e conta — antes tudo isso morava dentro da
 * sidebar e do corpo da página, o que não existe no template.
 *
 * `trailingSlash: true` faz o `usePathname` devolver `/admin/funis/`; sem
 * normalizar a barra final o item ativo nunca casa.
 */
function normalizar(caminho: string) {
  return caminho.length > 1 ? caminho.replace(/\/+$/, "") : caminho;
}

/**
 * Troca o último degrau pelo nome que a página publicou.
 *
 * A URL de uma ficha só tem o id, então a trilha mostraria "Afiliados › 11".
 * O nome vem do contexto (`useRotuloTrilha`) e substitui o id. Quebra de
 * expectativa à parte, é o único jeito de o shell — client — saber o nome sem
 * a página reescrever a trilha inteira.
 */
function comUltimoDegrau(
  trilha: { rotulo: string; href?: string }[],
  degrau: string | null,
): { rotulo: string; href?: string }[] {
  if (!degrau || trilha.length === 0) return trilha;
  const ultimo = trilha[trilha.length - 1];
  if (ultimo.rotulo === degrau) return trilha;
  return [...trilha.slice(0, -1), { rotulo: degrau, href: ultimo.href }];
}

export function AppShell({
  children,
  grupos,
  modulo,
  rotuloMenu,
  rotaLogout,
  rotaLogin,
  usuario,
  papelUsuario,
  trilha,
}: AppShellProps) {
  const caminho = normalizar(usePathname() || "");
  const ultimoDegrau = useUltimoDegrau();
  const router = useRouter();
  const [menuAberto, setMenuAberto] = useState(false);

  useEffect(() => {
    const fechar = () => setMenuAberto(false);
    const mq = window.matchMedia("(max-width: 900px)");
    const aoMudar = () => {
      if (!mq.matches) setMenuAberto(false);
    };
    window.addEventListener("popstate", fechar);
    mq.addEventListener("change", aoMudar);
    return () => {
      window.removeEventListener("popstate", fechar);
      mq.removeEventListener("change", aoMudar);
    };
  }, []);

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
          <MarcaCupula variante="painel" subtitulo={`Manager · ${modulo}`} />
        </div>

        <NavegacaoPainel grupos={grupos} caminho={caminho} rotuloMenu={rotuloMenu} />
      </aside>

      <MenuNavegacao
        aberto={menuAberto}
        onAbertoChange={setMenuAberto}
        grupos={grupos}
        caminho={caminho}
        modulo={modulo}
        rotuloMenu={rotuloMenu}
      />

      <div className="coluna">
        <span className="marca-pontilhada" aria-hidden="true" />
        <header className="topo">
          <div className="topo-linha">
            <div className="topo-inicio">
              <button
                type="button"
                className="menu-abrir"
                aria-label={`Abrir ${rotuloMenu.toLowerCase()}`}
                aria-expanded={menuAberto}
                aria-controls={menuAberto ? "menu-gaveta" : undefined}
                aria-haspopup="dialog"
                onClick={() => setMenuAberto(true)}
              >
                <Menu aria-hidden />
              </button>
              <nav className="topo-trilha" aria-label="Trilha de navegação">
                <ol>
                  {comUltimoDegrau(trilha, ultimoDegrau).map((t, i, arr) => {
                    const ultimo = i === arr.length - 1;
                    return (
                      <li key={`${t.rotulo}-${i}`}>
                        {ultimo || !t.href ? (
                          <span aria-current={ultimo ? "page" : undefined}>{t.rotulo}</span>
                        ) : (
                          <Link href={t.href}>{t.rotulo}</Link>
                        )}
                        {ultimo ? null : (
                          <span aria-hidden className="topo-separador">
                            <ChevronRight />
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </nav>
            </div>

            <div className="topo-acoes">
              <AlternarTema />
              <MenuUsuario nome={usuario} papel={papelUsuario} aoSair={sair} />
            </div>
          </div>
        </header>

        <main className="conteudo" id="conteudo">
          {children}
        </main>
      </div>
    </div>
  );
}

/* ícones por rota: o menu é montado nos wrappers, mas o mapa fica aqui para
   manter um único vocabulário visual entre admin e afiliado */
export const ICONES = {
  visaoGeral: <LayoutDashboard />,
  funis: <GitBranch />,
  afiliados: <Users />,
  administradores: <UserCog />,
  vendas: <BarChart3 />,
  corrida: <Trophy />,
  conquistas: <Medal />,
  eventos: <Radio />,
  dominios: <Globe />,
  pixels: <Tags />,
  regras: <BookOpen />,
  testes: <FlaskConical />,
};
