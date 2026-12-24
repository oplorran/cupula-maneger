import * as React from "react";
import { cn } from "@/lib/utils";
import { CelulaIdentidade } from "./avatar";
import { Progress } from "./progress";

/**
 * Lista de ranking visual — avatar, nome, barra de proporção e valor.
 *
 * A barra mostra a proporção relativa ao primeiro colocado (que é 100%).
 * O avatar usa hash determinístico de `CelulaIdentidade`.
 */
export interface RankingItemProps {
  /** Nome principal */
  nome: string;
  /** Texto secundário (email, código) */
  detalhe?: string | null;
  /** Valor exibido à direita (ex.: "R$ 130,75") */
  valor: React.ReactNode;
  /** 0 a 100 — proporção relativa ao primeiro */
  proporcao: number;
}

export interface RankingListProps {
  itens: RankingItemProps[];
  className?: string;
}

export function RankingList({ itens, className }: RankingListProps) {
  if (itens.length === 0) return null;

  return (
    <ul className={cn("m-0 grid list-none gap-4 p-0", className)}>
      {itens.map((item, i) => (
        <li key={`${item.nome}-${i}`} className="flex items-center gap-3">
          {/* posição */}
          <span
            className={cn(
              "grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums",
              i === 0
                ? "bg-primary-soft text-foreground"
                : "bg-muted text-muted-foreground",
            )}
            aria-label={`${i + 1}º lugar`}
          >
            {i + 1}
          </span>

          {/* identidade */}
          <div className="min-w-0 flex-1">
            <CelulaIdentidade principal={item.nome} secundaria={item.detalhe} />
          </div>

          {/* barra + valor */}
          <div className="grid w-28 shrink-0 justify-items-end gap-1.5">
            <span className="text-sm font-medium tabular-nums">{item.valor}</span>
            <Progress valor={item.proporcao} tom="marca" className="[&>div]:bg-chart-1" />
          </div>
        </li>
      ))}
    </ul>
  );
}
