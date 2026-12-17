import { redirect } from "next/navigation";
import { AfiliadoShell } from "@/components/AfiliadoShell";
import { sessaoAfiliado } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AfiliadoLayout({ children }: { children: React.ReactNode }) {
  const s = await sessaoAfiliado();
  if (!s) redirect("/afiliado/login");
  return <AfiliadoShell nome={s.nome || s.email}>{children}</AfiliadoShell>;
}
