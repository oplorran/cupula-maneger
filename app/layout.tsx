import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { ProvedorDeTema } from "@/components/ProvedorDeTema";

import "./globals.css";

const sans = Geist({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

const mono = Geist_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "Cúpula Manager",
  description: "Gestão de funis, checkouts, domínios, pixels e CAPI.",
};

export const viewport: Viewport = {
  // a barra do tema escuro acompanha o fundo em vez de destoar
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f6f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0b141a" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // `suppressHydrationWarning`: o `next-themes` escreve a classe `.dark` no
    // <html> antes da hidratação. Sem isso o React acusa divergência de atributo.
    <html lang="pt-BR" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <body>
        <ProvedorDeTema>{children}</ProvedorDeTema>
      </body>
    </html>
  );
}
