"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface GraficoReceitaProps {
  dados: { rotulo: string; valor: number }[];
  descricao?: string;
  altura?: number;
  className?: string;
}

function dinheiro(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function eixo(valor: number): string {
  if (valor >= 1000) return `${(valor / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return valor.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
}

function FormatarTooltip({ active, payload }: { active?: boolean; payload?: { payload: { rotulo: string; valor: number } }[] }) {
  if (!active || !payload?.[0]) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-md bg-card px-2.5 py-1.5 text-xs shadow-md ring-1 ring-foreground/10">
      <span className="text-muted-foreground">{d.rotulo}</span>
      <span className="ml-2 font-medium tabular-nums">{dinheiro(d.valor)}</span>
    </div>
  );
}

export function GraficoReceita({ dados, descricao, altura = 220, className }: GraficoReceitaProps) {
  if (dados.length === 0) return null;

  return (
    <div
      role="img"
      aria-label={descricao || `Gráfico de receita com ${dados.length} dias`}
      className={className}
    >
      <ResponsiveContainer width="100%" height={altura}>
        <AreaChart data={dados} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="rotulo"
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            interval="preserveStartEnd"
            minTickGap={24}
          />
          <YAxis
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={52}
            tickFormatter={eixo}
          />
          <Tooltip content={<FormatarTooltip />} />
          <Area
            type="monotone"
            dataKey="valor"
            stroke="var(--chart-1)"
            fill="var(--chart-1)"
            fillOpacity={0.18}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: "var(--chart-1)" }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
