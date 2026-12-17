import { redirect } from "next/navigation";
import { sessaoAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Home() {
  const s = await sessaoAdmin();
  redirect(s ? "/admin" : "/admin/login");
}
