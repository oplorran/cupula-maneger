import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { sessaoAfiliado } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginAfiliadoPage() {
  const s = await sessaoAfiliado();
  if (s) redirect("/afiliado");
  return <LoginForm papel="afiliado" />;
}
