import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Superfície básica.
 *
 * Base Vega: a separação é um `ring` de 1px a 10% do texto, não uma borda cheia —
 * borda + sombra ao mesmo tempo pesava demais na tela. `shadow-xs` é o único
 * degrau de elevação dos primitivos; `elevado` sobe para `--shadow-1`.
 */
export function Card({ className, elevado = false, ...props }: React.ComponentPropsWithoutRef<"div"> & { elevado?: boolean }) {
  return (
    <div
      data-slot="card"
      className={cn(
        "rounded-xl bg-card p-6 text-sm text-card-foreground shadow-xs ring-1 ring-foreground/10",
        elevado && "shadow-[var(--shadow-1)]",
        className,
      )}
      {...props}
    />
  );
}

/** Cartão com título e ação, rotulado por `aria-labelledby` gerado. */
export interface SectionCardProps extends Omit<React.ComponentPropsWithoutRef<"div">, "title"> {
  titulo: string;
  descricao?: string;
  acao?: React.ReactNode;
}

export function SectionCard({ className, titulo, descricao, acao, children, ...props }: SectionCardProps) {
  const id = React.useId();
  return (
    <section
      aria-labelledby={id}
      data-slot="section-card"
      className={cn("mb-4 flex flex-col gap-4 rounded-xl bg-card p-6 text-sm shadow-xs ring-1 ring-foreground/10", className)}
      {...props}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h2 id={id} className="text-base leading-normal font-medium">
            {titulo}
          </h2>
          {descricao ? <p className="m-0 text-sm text-muted-foreground">{descricao}</p> : null}
        </div>
        {acao}
      </div>
      {children}
    </section>
  );
}

/** Métrica: ícone em bloco da marca, número grande e título — molde do
 *  `statistics-card-01` da referência. `tom` tinge só o valor e o ícone. */
export interface MetricCardProps {
  rotulo: string;
  valor: React.ReactNode;
  detalhe?: string;
  tom?: "padrao" | "destaque" | "alerta";
  icone?: React.ReactNode;
  className?: string;
}

const ICONE_TOM = {
  padrao: "bg-primary/10 text-primary",
  destaque: "bg-primary/10 text-primary",
  alerta: "bg-warning/10 text-warning",
};

export function MetricCard({ rotulo, valor, detalhe, tom = "padrao", icone, className }: MetricCardProps) {
  return (
    <div data-slot="metric-card" className={cn("rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/10", className)}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          {icone ? (
            <span
              aria-hidden
              className={cn("grid size-8 shrink-0 place-items-center rounded-sm [&_svg]:size-4", ICONE_TOM[tom])}
            >
              {icone}
            </span>
          ) : null}
          <span className="text-2xl leading-none font-medium tracking-[-0.01em] tabular-nums">{valor}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold">{rotulo}</span>
          {detalhe ? <span className="text-xs text-muted-foreground">{detalhe}</span> : null}
        </div>
      </div>
    </div>
  );
}
