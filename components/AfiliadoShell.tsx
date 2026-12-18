"use client";

import { AppShell, ICONES, type ItemNavegacao } from "@/components/AppShell";

/**
 * Painel do afiliado.
 *
 * Antes a barra só tinha o nome e "Sair": sem navegação, a única tela do
 * afiliado acumulava links, domínios e pixels numa coluna longa.
 */
const MENU: ItemNavegacao[] = [
  { href: "/afiliado", label: "Início", exato: true, icone: ICONES.visaoGeral },
  { href: "/afiliado/links", label: "Links", icone: ICONES.funis },
  { href: "/afiliado/dominios", label: "Domínios", icone: ICONES.dominios },
];

export function AfiliadoShell({ children, nome }: { children: React.ReactNode; nome: string }) {
  return (
    <AppShell
      itens={MENU}
      modulo="Afiliado"
      rotuloMenu="Menu do afiliado"
      rotaLogout="/api/afiliado/logout"
      rotaLogin="/afiliado/login"
      identificacao={nome}
      usuario={nome}
      papelUsuario="Afiliado"
    >
      {children}
    </AppShell>
  );
}
