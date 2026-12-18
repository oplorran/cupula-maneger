"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

/**
 * Painel do afiliado.
 *
 * Antes a barra só tinha o nome e "Sair": não havia navegação nenhuma, então a
 * única tela do afiliado acumulava links, domínios e pixels numa coluna longa.
 */
const MENU = [
  { href: "/afiliado", label: "Início" },
  { href: "/afiliado/links", label: "Links" },
  { href: "/afiliado/dominios", label: "Domínios" },
];

export function AfiliadoShell({ children, nome }: { children: React.ReactNode; nome: string }) {
  const router = useRouter();
  const caminho = usePathname();

  async function sair() {
    await fetch("/api/afiliado/logout", { method: "POST" });
    router.push("/afiliado/login");
    router.refresh();
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="marca">
          Cúpula Manager
          <small>Afiliado</small>
        </div>
        <nav aria-label="Menu do afiliado" style={{ display: "contents" }}>
          {MENU.map((m) => {
            const ativo = m.href === "/afiliado" ? caminho === "/afiliado" : caminho.startsWith(`${m.href}/`);
            return (
              <Link
                key={m.href}
                href={m.href}
                className={ativo ? "menu-item ativo" : "menu-item"}
                aria-current={ativo ? "page" : undefined}
              >
                {m.label}
              </Link>
            );
          })}
        </nav>
        <div className="rodape">
          <div style={{ marginBottom: 8, color: "var(--barra-texto)" }}>{nome}</div>
          <button className="btn pequeno" style={{ width: "100%" }} onClick={sair}>
            Sair
          </button>
        </div>
      </aside>
      <main className="conteudo">{children}</main>
    </div>
  );
}
