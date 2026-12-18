import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // `trailingSlash` obriga o comparador de item ativo a normalizar a barra:
  // ver `normalizarCaminho` em components/ui/sidebar.tsx.
  trailingSlash: true,
  skipTrailingSlashRedirect: true,
  // Tipos deixam de ser ignorados: enquanto isso estava ligado, uma crase
  // perdida dentro de um template de SQL passou pelo build e só apareceu
  // quando alguém rodou `tsc` por conta própria.
  typescript: { ignoreBuildErrors: false },
  // Sem `turbopack.rules` para CSS: o pipeline agora é PostCSS
  // (`postcss.config.mjs`). Manter os dois processava o Tailwind duas vezes e
  // fazia o `@theme inline` perder o `inline`.
};

export default nextConfig;
