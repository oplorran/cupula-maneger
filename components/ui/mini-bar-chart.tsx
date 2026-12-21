"use client";

import { Bar, BarChart, ResponsiveContainer, Tooltip } from "recharts";

/**
 * Gráfico de barras compacto — Recharts.
 *
 * Renderizado no cliente (Recharts depende de DOM). O wrapper é decorativo
 * porque o valor agregado aparece no texto ao lado; `role="img"` com `aria-label`
 * dá contexto ao leitor de tela sem detalhar cada barra.
 */
export interface MiniBarChartProps {
  /** Cada item gera uma barra. Rótulo aparece no tooltip. */
  dados: { rotulo: string; valor: number }[];
  /** Token CSS para a cor da barra */
  cor?: string;
  /** Altura em px */
  altura?: number;
  /** Mostrar tooltip ao passar o mouse */
  tooltip?: boolean;
  /** Texto acessível descritivo */
  descricao?: string;
  className?: string;
}

function FormatarTooltip({ active, payload }: any) {
  if (!active || !payload?.[0]) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-md bg-card px-2.5 py-1.5 text-xs shadow-md ring-1 ring-foreground/10">
      <span className="text-muted-foreground">{d.rotulo}</span>
      <span className="ml-2 font-medium tabular-nums">{d.valor}</span>
    </div>
  );
}

export function MiniBarChart({
  dados,
  cor = "var(--chart-1)",
  altura = 128,
  tooltip = true,
  descricao,
  className,
}: MiniBarChartProps) {
  if (dados.length === 0) return null;

  return (
    <div
      role="img"
      aria-label={descricao || `Gráfico de barras com ${dados.length} valores`}
      className={className}
    >
      <ResponsiveContainer width="100%" height={altura}>
        <BarChart data={dados} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
          {tooltip ? (
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.3 }}
              content={<FormatarTooltip />}
            />
          ) : null}
          <Bar
            dataKey="valor"
            fill={cor}
            radius={[3, 3, 0, 0]}
            maxBarSize={24}
            background={{ fill: "color-mix(in oklab, var(--primary) 8%, transparent)", radius: 3 }}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
