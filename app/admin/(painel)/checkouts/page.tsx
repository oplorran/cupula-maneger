import { redirect } from "next/navigation";
import { sessaoAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * A tela de checkouts virou a página de produtos de cada funil — cadastrar
 * checkout longe do funil foi o que deixou produto sem dono. Quem tinha o
 * endereço antigo no favorito cai em Funis.
 */
export default async function AdminCheckoutsPage() {
  if (!(await sessaoAdmin())) return null;
  redirect("/admin/funis");
}
