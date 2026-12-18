import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  trailingSlash: true,
  skipTrailingSlashRedirect: true,
  // Tipos deixam de ser ignorados: enquanto isso estava ligado, uma crase
  // perdida dentro de um template de SQL passou pelo build e só apareceu
  // quando alguém rodou `tsc` por conta própria.
  typescript: { ignoreBuildErrors: false },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
