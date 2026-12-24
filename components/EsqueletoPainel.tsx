import type { CSSProperties } from "react";

/**
 * Esqueleto de carregamento do painel.
 *
 * O globo só entra nas telas que realmente mostram vendas por país.
 */

function Bloco({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div className={`animate-pulse rounded-md bg-muted ${className ?? ""}`} style={style} />;
}

export function EsqueletoPainel({ globo = false }: { globo?: boolean }) {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="apenas-leitor">Carregando…</span>

      <div className="titulo-pagina">
        <div>
          <Bloco style={{ width: 220, height: 26 }} />
          <Bloco style={{ width: 320, height: 13, marginTop: 10 }} />
        </div>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {[
          { id: "hoje", w: 72 },
          { id: "7", w: 72 },
          { id: "30", w: 80 },
          { id: "mes", w: 88 },
          { id: "custom", w: 112 },
        ].map((item) => (
          <Bloco key={item.id} style={{ width: item.w, height: 30 }} />
        ))}
      </div>

      {globo ? (
        <div className="mb-8 grid items-center gap-8 lg:grid-cols-[minmax(280px,480px)_1fr]">
          <div className="mx-auto aspect-square w-full max-w-[480px] animate-pulse rounded-full bg-chart-1/20" />
          <div>
            <Bloco style={{ width: 160, height: 28 }} />
            {[0, 1, 2, 3].map((i) => (
              <Bloco key={i} style={{ height: 28, marginTop: 12 }} />
            ))}
          </div>
        </div>
      ) : null}

      <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10">
        <Bloco style={{ width: 180, height: 18 }} />
        {[0, 1, 2, 3].map((i) => (
          <Bloco key={i} style={{ height: 38, marginTop: 12 }} />
        ))}
      </div>
    </div>
  );
}
