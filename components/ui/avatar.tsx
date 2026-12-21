import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Identidade visual de uma entidade em célula de tabela ou lista.
 *
 * Não usamos foto: afiliado, cliente e produto não têm imagem no banco, e
 * buscar gravatar deixaria a tabela dependente de terceiro. As iniciais são
 * derivadas do próprio texto, então o mesmo e-mail sempre gera o mesmo bloco —
 * reconhecível entre telas e estável entre recarregamentos.
 */
const MATIZES = [168, 190, 205, 232, 258, 288, 320, 22];

/** Hash simples e estável: soma dos code points deslocada pela posição. */
function matizDe(texto: string): number {
  let acumulado = 0;
  for (let i = 0; i < texto.length; i += 1) acumulado = (acumulado * 31 + texto.charCodeAt(i)) % 4096;
  return MATIZES[acumulado % MATIZES.length];
}

/**
 * Iniciais do nome; cai no e-mail quando não há nome, e aí pega a parte antes
 * do `@`. Uma letra só basta — duas de um e-mail ficariam ilegíveis.
 */
function iniciaisDe(texto: string): string {
  const limpo = texto.trim();
  if (!limpo) return "?";
  const semArroba = limpo.includes("@") ? limpo.split("@")[0] : limpo;
  const partes = semArroba.split(/[\s._-]+/).filter(Boolean);
  if (partes.length === 0) return semArroba.slice(0, 2).toUpperCase();
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

export interface AvatarProps extends Omit<React.ComponentPropsWithoutRef<"span">, "children"> {
  /** nome, e-mail ou produto — vira as iniciais e define o matiz */
  nome: string;
  /** quadrado para produto/logo, redondo para pessoa */
  formato?: "circulo" | "quadrado";
  tamanho?: "sm" | "md" | "lg";
}

const TAMANHOS = {
  sm: "size-8 text-xs",
  md: "size-9 text-sm",
  lg: "size-11 text-base",
};

export function Avatar({ nome, formato = "circulo", tamanho = "md", className, ...props }: AvatarProps) {
  const matiz = matizDe(nome);
  return (
    <span
      data-slot="avatar"
      aria-hidden
      style={{ "--avatar-matiz": matiz } as React.CSSProperties}
      className={cn(
        "grid shrink-0 place-items-center font-medium select-none",
        "bg-[oklch(0.94_0.03_var(--avatar-matiz))] text-[oklch(0.34_0.06_var(--avatar-matiz))]",
        "dark:bg-[oklch(0.3_0.04_var(--avatar-matiz))] dark:text-[oklch(0.86_0.06_var(--avatar-matiz))]",
        formato === "circulo" ? "rounded-full" : "rounded-sm",
        TAMANHOS[tamanho],
        className,
      )}
      {...props}
    >
      {iniciaisDe(nome)}
    </span>
  );
}

/** Bloco de identidade: inicial + linha forte + linha muda (e-mail/código). */
export function CelulaIdentidade({
  principal,
  secundaria,
  className,
}: {
  principal: string;
  secundaria?: string | null;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <Avatar nome={principal} tamanho="sm" />
      <div className="grid min-w-0">
        <span className="truncate font-medium text-card-foreground">{principal}</span>
        {secundaria ? <span className="truncate text-xs text-muted-foreground">{secundaria}</span> : null}
      </div>
    </div>
  );
}
