import * as React from "react";

import { cn } from "@/lib/utils";

/** Bloco cinza na forma do conteúdo. Anuncia uma vez só, pelo contêiner. */
export function Skeleton({ className, ...props }: React.ComponentPropsWithoutRef<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden
      className={cn("animate-[pulsar_1.4s_ease-in-out_infinite] rounded-sm bg-muted motion-reduce:animate-none", className)}
      {...props}
    />
  );
}

/**
 * Envelope que declara o carregamento. `aria-busy` + `aria-live` no topo, com
 * um texto só para o leitor — não um por esqueleto.
 */
export function SkeletonGroup({ children, rotulo = "Carregando…" }: { children: React.ReactNode; rotulo?: string }) {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">{rotulo}</span>
      {children}
    </div>
  );
}
