"use client";

/**
 * Fronteira do próprio layout raiz: só entra aqui quando o erro acontece acima
 * de `app/error.tsx` (no layout, no provider). Precisa renderizar `<html>`.
 */
export default function ErroGlobal({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="pt-BR">
      <body>
        <div className="min-h-screen bg-background p-6">
          <div className="mx-auto w-full max-w-[860px]">
            <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10">
              <h1>O sistema não conseguiu iniciar esta página</h1>
              <p className="m-0 mb-3 text-sm text-muted-foreground">Tente recarregar. Se persistir, o serviço pode estar fora do ar.</p>
              {error.digest ? <p className="m-0 mb-3 font-mono text-xs text-muted-foreground">código do erro: {error.digest}</p> : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <button className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-md bg-primary px-2.5 text-sm font-medium text-primary-foreground no-underline shadow-xs" onClick={reset}>Tentar de novo</button>
              </div>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
