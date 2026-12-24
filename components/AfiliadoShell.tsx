"use client";

import { usePathname } from "next/navigation";

import { AppShell, ICONES, type GrupoNavegacao } from "@/components/AppShell";

/**
 * Painel do afiliado.
 *
 * Antes a barra só tinha o nome e "Sair": sem navegação, a única tela do
 * afiliado acumulava links, domínios e pixels numa coluna longa.
 */
const MENU: GrupoNavegacao[] = [
  {
    rotulo: "Divulgação",
    itens: [
      { href: "/afiliado", label: "Início", exato: true, icone: ICONES.visaoGeral },
      { href: "/afiliado/vendas", label: "Vendas", icone: ICONES.vendas },
      { href: "/afiliado/conquistas", label: "Conquistas", icone: ICONES.conquistas },
      { href: "/afiliado/links", label: "Produtos", icone: ICONES.funis },
      { href: "/afiliado/dominios", label: "Domínios", icone: ICONES.dominios },
      { href: "/afiliado/testes", label: "Testes", icone: ICONES.testes },
    ],
  },
];

const ROTULOS: Record<string, string> = {
  afiliado: "Início",
  vendas: "Vendas",
  conquistas: "Conquistas",
  links: "Produtos",
  dominios: "Domínios",
  testes: "Testes",
};

function trilhaDe(caminho: string) {
  const partes = caminho.split("/").filter(Boolean);
  return partes.map((p, i) => ({
    rotulo: ROTULOS[p] ?? p,
    href: i === partes.length - 1 ? undefined : `/${partes.slice(0, i + 1).join("/")}`,
  }));
}

export function AfiliadoShell({ children, nome }: { children: React.ReactNode; nome: string }) {
  const caminho = usePathname() || "/afiliado";
  return (
    <AppShell
      grupos={MENU}
      modulo="Afiliado"
      rotuloMenu="Menu do afiliado"
      rotaLogout="/api/afiliado/logout"
      rotaLogin="/afiliado/login"
      usuario={nome}
      papelUsuario="Afiliado"
      trilha={trilhaDe(caminho)}
    >
      {children}
    </AppShell>
  );
}
