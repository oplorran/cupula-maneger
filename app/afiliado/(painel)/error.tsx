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
    <div className="cartao">
      <h1>Não foi possível carregar esta tela</h1>
      <p className="dica">
        A falha é do servidor, não dos seus links. Tente de novo; seus dados continuam salvos.
      </p>
      {error.digest ? <p className="mono dica">código do erro: {error.digest}</p> : null}
      <div className="acoes esp-topo-largo">
        <button className="btn ok" onClick={reset}>Tentar de novo</button>
        <a className="btn" href="/afiliado">Ir para o início</a>
      </div>
    </div>
  );
}
