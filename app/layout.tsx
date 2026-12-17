import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cúpula Manager",
  description: "Gestão de funis, checkouts, domínios, pixels e CAPI.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
