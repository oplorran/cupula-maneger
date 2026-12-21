"use client";

import * as React from "react";

/**
 * Último degrau da trilha.
 *
 * A trilha é montada no shell a partir da URL, mas a URL de uma ficha carrega o
 * id (`Afiliados › 11`). O shell é client e a página é server, então o nome real
 * chega por contexto: a página publica `rotulo` enquanto estiver montada e o
 * shell troca o id por ele. Sem contexto, cai no id — nunca some.
 */
const ContextoTrilha = React.createContext<{ rotulo: string | null; definir: (r: string | null) => void } | null>(null);

export function ProvedorTrilha({ children }: { children: React.ReactNode }) {
  const [rotulo, setRotulo] = React.useState<string | null>(null);
  const valor = React.useMemo(() => ({ rotulo, definir: setRotulo }), [rotulo]);
  return <ContextoTrilha.Provider value={valor}>{children}</ContextoTrilha.Provider>;
}

/** publicado pela ficha: `useRotuloTrilha(a.nome || a.email)` */
export function useRotuloTrilha(rotulo: string | null | undefined) {
  const ctx = React.useContext(ContextoTrilha);
  const definir = ctx?.definir;
  React.useEffect(() => {
    if (!definir) return;
    definir(rotulo || null);
    return () => definir(null);
  }, [definir, rotulo]);
}

/** lido pelo shell; `null` quando a página não publicou nada */
export function useUltimoDegrau() {
  return React.useContext(ContextoTrilha)?.rotulo ?? null;
}
