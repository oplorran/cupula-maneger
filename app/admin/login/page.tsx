import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { sessaoAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginAdminPage() {
  const s = await sessaoAdmin();
  if (s) redirect("/admin");
  return <LoginForm papel="admin" />;
}
