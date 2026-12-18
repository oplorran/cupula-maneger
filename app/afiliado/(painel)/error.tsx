"use client";

import { useEffect } from "react";

/**
 * Fronteira de erro do painel de afiliado.
 *
 * O admin já tinha a sua. Sem esta, o afiliado — que é a pessoa que menos
 * conhece o sistema — caía no erro genérico do Next, fora do layout, sem menu
 * e sem saber de quem era a culpa.
 */
export default function ErroAfiliado({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[afiliado]", error.message, error.digest || "");
  }, [error]);

  return (
    <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10">
      <h1>Não foi possível carregar esta tela</h1>
      <p className="m-0 mb-3 text-sm text-muted-foreground">
        A falha é do servidor, não dos seus links. Tente de novo; seus dados continuam salvos.
      </p>
      {error.digest ? <p className="m-0 mb-3 font-mono text-xs text-muted-foreground">código do erro: {error.digest}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-md bg-primary px-2.5 text-sm font-medium text-primary-foreground no-underline shadow-xs" onClick={reset}>Tentar de novo</button>
        <a className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-md border border-border bg-background px-2.5 text-sm font-medium text-foreground no-underline shadow-xs" href="/afiliado">Ir para o início</a>
      </div>
    </div>
  );
}
