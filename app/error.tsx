"use client";

import { useEffect } from "react";

/**
 * Fronteira de erro raiz.
 *
 * As telas de login e a página de funil ficam fora dos dois painéis; sem esta
 * fronteira, um `throw` de banco ali derrubava tudo para o erro do Next.
 */
export default function Erro({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[raiz]", error.message, error.digest || "");
  }, [error]);

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="mx-auto w-full max-w-[860px]">
        <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10">
          <h1>Algo falhou ao carregar</h1>
          <p className="m-0 mb-3 text-sm text-muted-foreground">
            O erro não é seu. Tente de novo; se continuar, avise o suporte informando o código abaixo.
          </p>
          {error.digest ? <p className="m-0 mb-3 font-mono text-xs text-muted-foreground">código do erro: {error.digest}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-md bg-primary px-2.5 text-sm font-medium text-primary-foreground no-underline shadow-xs" onClick={reset}>Tentar de novo</button>
            <a className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-md border border-border bg-background px-2.5 text-sm font-medium text-foreground no-underline shadow-xs" href="/admin">Área administrativa</a>
          </div>
        </div>
      </div>
    </div>
  );
}
