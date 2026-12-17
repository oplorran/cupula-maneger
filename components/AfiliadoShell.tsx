"use client";

import { useRouter } from "next/navigation";

export function AfiliadoShell({ children, nome }: { children: React.ReactNode; nome: string }) {
  const router = useRouter();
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
        <div className="rodape">
          <div style={{ marginBottom: 8, color: "#cfe0e4" }}>{nome}</div>
          <button className="btn pequeno" style={{ width: "100%" }} onClick={sair}>
            Sair
          </button>
        </div>
      </aside>
      <main className="conteudo">{children}</main>
    </div>
  );
}
