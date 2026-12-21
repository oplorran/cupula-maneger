import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Superfície básica.
 *
 * Base Vega: a separação é um `ring` de 1px a 10% do texto, não uma borda cheia —
 * borda + sombra ao mesmo tempo pesava demais na tela. `shadow-xs` é o único
 * degrau de elevação dos primitivos; `elevado` sobe para `--shadow-1`.
 *
 * O ritmo é do cartão, não de cada filho: `gap-6 py-6` no invólucro e os filhos
 * só com `px-6`. É o que permite tabela full-bleed (a barra de filtro e o
 * `<table>` chegam à borda) sem gambiarra de margem negativa, porque o corte é
 * do `overflow-hidden` — e também é ele que arredonda o canto da tabela.
 */
export function Card({ className, elevado = false, ...props }: React.ComponentPropsWithoutRef<"div"> & { elevado?: boolean }) {
  return (
    <div
      data-slot="card"
      className={cn(
        "flex flex-col gap-6 overflow-hidden rounded-xl bg-card py-6 text-sm text-card-foreground",
        "shadow-xs ring-1 ring-foreground/10",
        "dark:shadow-md dark:shadow-black/20 dark:ring-white/[0.06]",
        elevado && "shadow-[var(--shadow-1)] dark:shadow-lg dark:shadow-black/30",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.ComponentPropsWithoutRef<"div">) {
  return <div data-slot="card-header" className={cn("flex flex-col gap-1.5 px-6", className)} {...props} />;
}

export function CardContent({ className, ...props }: React.ComponentPropsWithoutRef<"div">) {
  return <div data-slot="card-content" className={cn("px-6", className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.ComponentPropsWithoutRef<"div">) {
  return <div data-slot="card-footer" className={cn("flex items-center gap-2 px-6", className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.ComponentPropsWithoutRef<"h3">) {
  return <h3 data-slot="card-title" className={cn("text-base leading-normal font-semibold", className)} {...props} />;
}

export function CardDescription({ className, ...props }: React.ComponentPropsWithoutRef<"p">) {
  return <p data-slot="card-description" className={cn("m-0 text-sm text-muted-foreground", className)} {...props} />;
}

/** Cartão com título e ação, rotulado por `aria-labelledby` gerado. */
export interface SectionCardProps extends Omit<React.ComponentPropsWithoutRef<"div">, "title"> {
  titulo: string;
  descricao?: string;
  acao?: React.ReactNode;
  /** zera o padding lateral do conteúdo: para tabela full-bleed */
  semRecuo?: boolean;
}

export function SectionCard({
  className,
  titulo,
  descricao,
  acao,
  semRecuo = false,
  children,
  ...props
}: SectionCardProps) {
  const id = React.useId();
  return (
    <section
      aria-labelledby={id}
      data-slot="section-card"
      className={cn(
        "mb-4 flex flex-col rounded-xl bg-card text-sm shadow-xs ring-1 ring-foreground/10",
        className,
      )}
      {...props}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-6 pt-6">
        <div className="grid gap-1">
          <h2 id={id} className="text-base leading-normal font-semibold">
            {titulo}
          </h2>
          {descricao ? <p className="m-0 text-sm text-muted-foreground">{descricao}</p> : null}
        </div>
        {acao}
      </div>
      <div className={cn("py-6", semRecuo ? "" : "px-6")}>{children}</div>
    </section>
  );
}

/**
 * Métrica: ícone em bloco tingido, número grande, título e variação.
 *
 * `variacao` recebe o delta já formatado (ex.: "+12%") e o `tendencia` decide a
 * cor — subir nem sempre é bom, então a cor não é inferida do sinal. `neutro`
 * existe para métrica sem base de comparação, que é o caso quando não há
 * período anterior.
 */
export interface MetricCardProps {
  rotulo: string;
  valor: React.ReactNode;
  detalhe?: string;
  tom?: "padrao" | "destaque" | "alerta";
  icone?: React.ReactNode;
  variacao?: string;
  tendencia?: "alta" | "baixa" | "neutro";
  /** Indicador visual à direita: sparkline, mini donut, etc. */
  indicador?: React.ReactNode;
  className?: string;
}

const ICONE_TOM = {
  padrao: "bg-primary/10 text-primary dark:bg-primary/20",
  destaque: "bg-primary/15 text-primary dark:bg-primary/25 dark:text-[var(--tc-teal-400)]",
  alerta: "bg-warning/10 text-warning dark:bg-warning/20",
};

const VARIACAO_TOM = {
  alta: "text-success",
  baixa: "text-destructive",
  neutro: "text-muted-foreground",
};

export function MetricCard({
  rotulo,
  valor,
  detalhe,
  tom = "padrao",
  icone,
  variacao,
  tendencia = "neutro",
  indicador,
  className,
}: MetricCardProps) {
  return (
    <div
      data-slot="metric-card"
      className={cn(
        "flex gap-4 rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10",
        "dark:shadow-md dark:shadow-black/20 dark:ring-white/[0.06]",
        className,
      )}
    >
      <div className="flex flex-1 flex-col gap-4">
        <div className="flex items-center gap-3">
          {icone ? (
            <span
              aria-hidden
              className={cn("grid size-10 shrink-0 place-items-center rounded-lg [&_svg]:size-5", ICONE_TOM[tom])}
            >
              {icone}
            </span>
          ) : null}
          <span className="text-3xl leading-none font-bold tracking-[-0.02em] tabular-nums">{valor}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold">{rotulo}</span>
          <span className="text-sm text-muted-foreground">
            {variacao ? <span className={cn("font-medium", VARIACAO_TOM[tendencia])}>{variacao}</span> : null}
            {variacao && detalhe ? " " : null}
            {detalhe}
          </span>
        </div>
      </div>
      {indicador ? (
        <div className="flex shrink-0 items-center">{indicador}</div>
      ) : null}
    </div>
  );
}
