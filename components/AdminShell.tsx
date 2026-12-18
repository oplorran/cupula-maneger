"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const MENU = [
  { href: "/admin", label: "Visão geral" },
  { href: "/admin/funis", label: "Funis" },
  { href: "/admin/afiliados", label: "Afiliados" },
  { href: "/admin/vendas", label: "Vendas" },
  { href: "/admin/eventos", label: "Eventos CAPI" },
  { href: "/admin/dominios", label: "Domínios" },
  { href: "/admin/pixels", label: "Pixels do produtor" },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const caminho = usePathname();
  const router = useRouter();

  async function sair() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <div className="shell">
      {/* `nav` + `aria-current`: sem isso o item ativo era só cor, invisível
          para leitor de tela. Na tela estreita a barra rola na horizontal. */}
      <aside className="sidebar">
        <div className="marca">
          Cúpula Manager
          <small>Administração</small>
        </div>
        <nav aria-label="Menu principal" style={{ display: "contents" }}>
          {MENU.map((m) => {
            const ativo = m.href === "/admin" ? caminho === "/admin" : caminho === m.href || caminho.startsWith(`${m.href}/`);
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
          <button className="btn pequeno" style={{ width: "100%" }} onClick={sair}>
            Sair
          </button>
        </div>
      </aside>
      <main className="conteudo">{children}</main>
    </div>
  );
}
