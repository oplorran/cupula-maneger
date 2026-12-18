import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Junta classes resolvendo conflito do Tailwind pela última declarada.
 * Todo componente de `components/ui` passa o `className` do chamador por aqui,
 * senão uma variante e uma sobra de estilo brigam pela mesma propriedade.
 */
export function cn(...entradas: ClassValue[]) {
  return twMerge(clsx(entradas));
}
