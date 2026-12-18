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
      { href: "/afiliado/links", label: "Links", icone: ICONES.funis },
      { href: "/afiliado/dominios", label: "Domínios", icone: ICONES.dominios },
    ],
  },
];

const ROTULOS: Record<string, string> = {
  afiliado: "Início",
  links: "Links",
  dominios: "Domínios",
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
