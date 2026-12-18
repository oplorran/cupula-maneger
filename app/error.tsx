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
    <div className="pagina-larga">
      <div className="conteudo-largo">
        <div className="cartao">
          <h1>Algo falhou ao carregar</h1>
          <p className="dica">
            O erro não é seu. Tente de novo; se continuar, avise o suporte informando o código abaixo.
          </p>
          {error.digest ? <p className="mono dica">código do erro: {error.digest}</p> : null}
          <div className="acoes esp-topo-largo">
            <button className="btn ok" onClick={reset}>Tentar de novo</button>
            <a className="btn" href="/admin">Área administrativa</a>
          </div>
        </div>
      </div>
    </div>
  );
}
