"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Anel circular de proporção — inspirado no CircularProgress do AdminCN.
 *
 * SVG puro, sem dependência. O número central é texto real com contraste AA;
 * o anel é decorativo (`aria-hidden` no SVG, `role="meter"` no wrapper).
 */
export interface DonutGaugeProps {
  /** 0 a 100 */
  valor: number;
  /** Rótulo central; default: valor + "%" */
  rotuloCentral?: React.ReactNode;
  /** Legenda abaixo do anel */
  legenda?: string;
  tom?: "marca" | "ok" | "aviso" | "erro";
  /** Diâmetro em px */
  tamanho?: number;
  /** Espessura do traço */
  espessura?: number;
  className?: string;
}

const COR_TOM = {
  marca: "var(--chart-1)",
  ok: "var(--success)",
  aviso: "var(--warning)",
  erro: "var(--destructive)",
};

export function DonutGauge({
  valor,
  rotuloCentral,
  legenda,
  tom = "marca",
  tamanho = 120,
  espessura = 10,
  className,
}: DonutGaugeProps) {
  const grampeado = Math.min(100, Math.max(0, Number.isFinite(valor) ? valor : 0));
  const raio = (tamanho - espessura) / 2;
  const circunferencia = 2 * Math.PI * raio;
  const deslocamento = circunferencia - (grampeado / 100) * circunferencia;
  const centro = tamanho / 2;

  return (
    <div
      role="meter"
      aria-valuenow={Math.round(grampeado)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={legenda || `${Math.round(grampeado)}%`}
      className={cn("inline-flex flex-col items-center gap-2", className)}
    >
      <div className="relative inline-flex items-center justify-center">
      <svg
        aria-hidden
        width={tamanho}
        height={tamanho}
        viewBox={`0 0 ${tamanho} ${tamanho}`}
        className="rotate-[-90deg]"
      >
        {/* trilha de fundo */}
        <circle
          cx={centro}
          cy={centro}
          r={raio}
          fill="none"
          stroke="var(--muted)"
          strokeWidth={espessura}
        />
        {/* arco preenchido */}
        <circle
          cx={centro}
          cy={centro}
          r={raio}
          fill="none"
          stroke={COR_TOM[tom]}
          strokeWidth={espessura}
          strokeLinecap="round"
          strokeDasharray={circunferencia}
          strokeDashoffset={deslocamento}
          className="transition-[stroke-dashoffset] duration-500 motion-reduce:transition-none"
        />
      </svg>

      {/* rótulo central posicionado sobre o SVG */}
      <div
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
        aria-hidden
      >
        <span className="text-2xl font-semibold tabular-nums">
          {rotuloCentral ?? `${Math.round(grampeado)}%`}
        </span>
      </div>
      </div>

      {legenda ? (
        <span className="text-center text-sm text-muted-foreground">{legenda}</span>
      ) : null}
    </div>
  );
}
