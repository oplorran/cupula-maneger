"use client";

import { useEffect } from "react";

/**
 * Fronteira de erro do painel admin.
 *
 * Sem `error.tsx`, um `throw` em Server Component (banco fora, consulta que
 * estourou) derrubava a tela para o erro genérico do Next, fora do layout — o
 * admin perdia o menu e não sabia se o problema era dele.
 *
 * `reset` refaz a renderização do trecho sem recarregar o app inteiro.
 */
export default function ErroAdmin({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[admin]", error.message, error.digest || "");
  }, [error]);

  return (
    <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10">
      <h1>Não foi possível carregar esta tela</h1>
      <p className="m-0 mb-3 text-sm text-muted-foreground">
        O erro não é seu: a consulta falhou do lado do servidor. Tente de novo; se persistir, o banco pode
        estar fora.
      </p>
      {error.digest ? <p className="m-0 mb-3 font-mono text-xs text-muted-foreground">código do erro: {error.digest}</p> : null}
      <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
        <button className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-md bg-primary px-2.5 text-sm font-medium text-primary-foreground no-underline shadow-xs" onClick={reset}>Tentar de novo</button>
        <a className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-md border border-border bg-background px-2.5 text-sm font-medium text-foreground no-underline shadow-xs" href="/admin">Ir para a visão geral</a>
      </div>
    </div>
  );
}
