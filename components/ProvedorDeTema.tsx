"use client";

import { ThemeProvider } from "next-themes";

/**
 * `defaultTheme="system"` respeita a preferência do sistema na primeira visita
 * e o `next-themes` persiste a escolha manual no localStorage depois disso.
 * `disableTransitionOnChange` evita a transição de todas as cores ao alternar.
 */
export function ProvedorDeTema({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
    </ThemeProvider>
  );
}
