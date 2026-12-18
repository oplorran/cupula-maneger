"use client";

/**
 * Fronteira do próprio layout raiz: só entra aqui quando o erro acontece acima
 * de `app/error.tsx` (no layout, no provider). Precisa renderizar `<html>`.
 */
export default function ErroGlobal({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="pt-BR">
      <body>
        <div className="pagina-larga">
          <div className="conteudo-largo">
            <div className="cartao">
              <h1>O sistema não conseguiu iniciar esta página</h1>
              <p className="dica">Tente recarregar. Se persistir, o serviço pode estar fora do ar.</p>
              {error.digest ? <p className="mono dica">código do erro: {error.digest}</p> : null}
              <div className="acoes esp-topo-largo">
                <button className="btn ok" onClick={reset}>Tentar de novo</button>
              </div>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
