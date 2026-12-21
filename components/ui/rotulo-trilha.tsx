"use client";

import { useRotuloTrilha } from "@/components/ui/trilha-contexto";

/**
 * Publica o nome real no último degrau da trilha.
 *
 * Precisa ser componente client: a página é server, e hook de client não roda
 * dentro dela. O uso aqui é só efeito colateral — não renderiza nada.
 */
export function RotuloTrilha({ rotulo }: { rotulo: string }) {
  useRotuloTrilha(rotulo);
  return null;
}
