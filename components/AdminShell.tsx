"use client";

import { usePathname } from "next/navigation";

import { AppShell, ICONES, type GrupoNavegacao } from "@/components/AppShell";

const MENU: GrupoNavegacao[] = [
  {
    rotulo: "Operação",
    itens: [
      { href: "/admin", label: "Visão geral", exato: true, icone: ICONES.visaoGeral },
      { href: "/admin/funis", label: "Funis", icone: ICONES.funis },
      { href: "/admin/vendas", label: "Vendas", icone: ICONES.vendas },
      { href: "/admin/corrida", label: "Corrida", icone: ICONES.corrida },
      { href: "/admin/conquistas", label: "Conquistas", icone: ICONES.conquistas },
      { href: "/admin/eventos", label: "Eventos CAPI", icone: ICONES.eventos },
    ],
  },
  {
    rotulo: "Cadastros",
    itens: [
      { href: "/admin/afiliados", label: "Afiliados", icone: ICONES.afiliados },
      { href: "/admin/usuarios", label: "Administradores", icone: ICONES.administradores },
      { href: "/admin/dominios", label: "Domínios", icone: ICONES.dominios },
      { href: "/admin/pixels", label: "Pixels do produtor", icone: ICONES.pixels },
    ],
  },
  {
    rotulo: "Documentação",
    itens: [
      { href: "/admin/regras", label: "Regras de negócio", icone: ICONES.regras },
    ],
  },
];

/** rótulos por segmento: a trilha precisa de nome legível, não do slug */
const ROTULOS: Record<string, string> = {
  admin: "Início",
  funis: "Funis",
  vendas: "Vendas",
  corrida: "Corrida",
  conquistas: "Conquistas",
  eventos: "Eventos CAPI",
  afiliados: "Afiliados",
  usuarios: "Administradores",
  dominios: "Domínios",
  pixels: "Pixels do produtor",
  catalogo: "Catálogo",
  regras: "Regras de negócio",
};

/**
 * Trilha derivada da rota.
 *
 * O template faz o mesmo (`pathname.split('/')`); aqui os segmentos passam por
 * um mapa de rótulos. Um id de ficha cai no próprio valor do segmento — é o
 * único ponto em que a trilha não tem nome bonito, e a alternativa seria um
 * contexto só para isso.
 */
function trilhaDe(caminho: string) {
  const partes = caminho.split("/").filter(Boolean);
  return partes.map((p, i) => ({
    rotulo: ROTULOS[p] ?? p,
    href: i === partes.length - 1 ? undefined : `/${partes.slice(0, i + 1).join("/")}`,
  }));
}

export function AdminShell({
  children,
  usuario,
  papelUsuario,
}: {
  children: React.ReactNode;
  usuario: string;
  papelUsuario: string;
}) {
  const caminho = usePathname() || "/admin";
  return (
    <AppShell
      grupos={MENU}
      modulo="Administração"
      rotuloMenu="Menu principal"
      rotaLogout="/api/admin/logout"
      rotaLogin="/admin/login"
      usuario={usuario}
      papelUsuario={papelUsuario}
      trilha={trilhaDe(caminho)}
    >
      {children}
    </AppShell>
  );
}
