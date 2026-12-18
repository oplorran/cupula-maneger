import { redirect } from "next/navigation";

import { AdminShell } from "@/components/AdminShell";
import { sessaoAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const s = await sessaoAdmin();
  if (!s) redirect("/admin/login");
  return (
    <AdminShell usuario={s.nome || s.email} papelUsuario={s.email}>
      {children}
    </AdminShell>
  );
}
