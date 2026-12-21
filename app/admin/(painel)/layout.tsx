import { redirect } from "next/navigation";

import { AdminShell } from "@/components/AdminShell";
import { ProvedorTrilha } from "@/components/ui/trilha-contexto";
import { sessaoAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const s = await sessaoAdmin();
  if (!s) redirect("/admin/login");
  return (
    <ProvedorTrilha>
      <AdminShell usuario={s.nome || s.email} papelUsuario={s.email}>
        {children}
      </AdminShell>
    </ProvedorTrilha>
  );
}
