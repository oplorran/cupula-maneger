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

/** Métrica: rótulo pequeno em maiúscula, número grande tabular. */
export interface MetricCardProps {
  rotulo: string;
  valor: React.ReactNode;
  detalhe?: string;
  tom?: "padrao" | "destaque" | "alerta";
  className?: string;
}

const TONS_METRICA = {
  padrao: "bg-card",
  destaque: "bg-primary-soft",
  alerta: "bg-warning-surface",
};

export function MetricCard({ rotulo, valor, detalhe, tom = "padrao", className }: MetricCardProps) {
  return (
    <div
      data-slot="metric-card"
      className={cn("rounded-xl p-4 shadow-xs ring-1 ring-foreground/10", TONS_METRICA[tom], className)}
    >
      <dl className="m-0">
        <dt className="text-xs tracking-[0.4px] text-muted-foreground uppercase">{rotulo}</dt>
        <dd className="mt-1 text-2xl font-medium tabular-nums">{valor}</dd>
      </dl>
      {detalhe ? <p className="mt-0.5 text-xs text-muted-foreground">{detalhe}</p> : null}
    </div>
  );
}
