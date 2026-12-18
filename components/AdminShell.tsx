"use client";

import { AppShell, ICONES, type ItemNavegacao } from "@/components/AppShell";

const MENU: ItemNavegacao[] = [
  { href: "/admin", label: "Visão geral", exato: true, icone: ICONES.visaoGeral },
  { href: "/admin/funis", label: "Funis", icone: ICONES.funis },
  { href: "/admin/afiliados", label: "Afiliados", icone: ICONES.afiliados },
  { href: "/admin/vendas", label: "Vendas", icone: ICONES.vendas },
  { href: "/admin/eventos", label: "Eventos CAPI", icone: ICONES.eventos },
  { href: "/admin/dominios", label: "Domínios", icone: ICONES.dominios },
  { href: "/admin/pixels", label: "Pixels do produtor", icone: ICONES.pixels },
];

export function AdminShell({
  children,
  usuario,
  papelUsuario,
}: {
  children: React.ReactNode;
  usuario: string;
  papelUsuario: string;
}) {
  return (
    <AppShell
      itens={MENU}
      modulo="Administração"
      rotuloMenu="Menu principal"
      rotaLogout="/api/admin/logout"
      rotaLogin="/admin/login"
      usuario={usuario}
      papelUsuario={papelUsuario}
    >
      {children}
    </AppShell>
  );
}
