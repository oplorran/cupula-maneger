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
    <div className="cartao">
      <h1>Não foi possível carregar esta tela</h1>
      <p className="dica">
        O erro não é seu: a consulta falhou do lado do servidor. Tente de novo; se persistir, o banco pode
        estar fora.
      </p>
      {error.digest ? <p className="mono dica">código do erro: {error.digest}</p> : null}
      <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
        <button className="btn ok" onClick={reset}>Tentar de novo</button>
        <a className="btn" href="/admin">Ir para a visão geral</a>
      </div>
    </div>
  );
}
