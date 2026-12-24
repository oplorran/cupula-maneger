"use client";

import * as React from "react";
import { Search } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Toolbar de filtro acima da tabela.
 *
 * O molde é o da referência: rótulo acima do campo, ícone de busca embutido à
 * esquerda e recorte à direita. Listas com teto (`LIMIT`) reconsultam o
 * servidor; as demais filtram a fatia já carregada.
 *
 * Todo campo tem `<label>` ligado por `htmlFor`, então o leitor de tela anuncia
 * "Buscar por e-mail" e não "campo de texto".
 */
export interface OpcaoFiltro {
  valor: string;
  rotulo: string;
}

export function BarraFiltros({ className, children, ...props }: React.ComponentPropsWithoutRef<"div">) {
  return <div className={cn("flex flex-wrap items-end gap-3 px-4 py-3", className)} {...props}>{children}</div>;
}

export function CampoBusca({
  id,
  rotulo,
  valor,
  aoMudar,
  placeholder,
  className,
}: {
  id: string;
  rotulo: string;
  valor: string;
  aoMudar: (valor: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn("grid w-full gap-2 sm:w-64", className)}>
      <label htmlFor={id} className="text-sm font-medium text-card-foreground">
        {rotulo}
      </label>
      <div className="relative">
        <input
          id={id}
          type="search"
          value={valor}
          onChange={(e) => aoMudar(e.target.value)}
          placeholder={placeholder || `Buscar ${rotulo.toLowerCase()}`}
          className={cn(
            "peer h-9 w-full rounded-md border border-field-border bg-input pr-3 pl-9 text-sm text-foreground",
            "placeholder:text-muted-foreground",
            "focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none",
            "[&::-webkit-search-cancel-button]:appearance-none",
          )}
        />
        <span className="pointer-events-none absolute inset-y-0 left-0 grid place-items-center pl-3 text-muted-foreground">
          <Search aria-hidden size={16} />
        </span>
      </div>
    </div>
  );
}

export function CampoSelect({
  id,
  rotulo,
  valor,
  opcoes,
  aoMudar,
  className,
}: {
  id: string;
  rotulo: string;
  valor: string;
  opcoes: OpcaoFiltro[];
  aoMudar: (valor: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("grid w-full gap-2 sm:w-44", className)}>
      <label htmlFor={id} className="text-sm font-medium text-card-foreground">
        {rotulo}
      </label>
      <select
        id={id}
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        className={cn(
          "h-9 w-full rounded-md border border-field-border bg-input px-2 text-sm text-foreground",
          "focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none",
        )}
      >
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.rotulo}
          </option>
        ))}
      </select>
    </div>
  );
}

export function CampoData({
  id,
  rotulo,
  valor,
  aoMudar,
  min,
  max,
  invalido = false,
  className,
}: {
  id: string;
  rotulo: string;
  valor: string;
  aoMudar: (valor: string) => void;
  min?: string;
  max?: string;
  invalido?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("grid w-full gap-2 sm:w-44", className)}>
      <label htmlFor={id} className="text-sm font-medium text-card-foreground">
        {rotulo}
      </label>
      <input
        id={id}
        type="date"
        value={valor}
        min={min}
        max={max}
        aria-invalid={invalido || undefined}
        onChange={(e) => aoMudar(e.target.value)}
        className={cn(
          "h-9 w-full rounded-md border border-field-border bg-input px-2 text-sm text-foreground",
          "focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none",
          invalido && "border-destructive",
        )}
      />
    </div>
  );
}

/** Botão de limpar; só aparece quando há filtro ativo. */
export function LimparFiltros({ aoLimpar, visivel }: { aoLimpar: () => void; visivel: boolean }) {
  if (!visivel) return null;
  return (
    <button
      type="button"
      onClick={aoLimpar}
      className="h-9 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
    >
      Limpar filtros
    </button>
  );
}
