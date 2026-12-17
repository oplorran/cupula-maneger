import { CheckoutsAdmin } from "@/components/AdminForms";
import { sessaoAdmin } from "@/lib/auth";
import { listarCheckoutLinks } from "@/lib/checkout-mapa";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminCheckoutsPage() {
  if (!(await sessaoAdmin())) return null;
  await garantirSchema();
  const [links, funis] = await Promise.all([
    listarCheckoutLinks(),
    sql<{ id: string; nome: string; projeto: string; site_cupula: string | null; base_url: string; ativo: boolean; ordem: number; idiomas: string }>(
      `SELECT id, nome, projeto, site_cupula, base_url, ativo, ordem, idiomas FROM funis ORDER BY ordem, nome`,
    ),
  ]);
  return (
    <>
      <div className="titulo-pagina">
        <div>
          <h1>Checkouts</h1>
          <div className="sub">Checkouts por funil, idioma e produto — lidos do banco pelos funis (CS-005/CS-006)</div>
        </div>
      </div>
      <CheckoutsAdmin links={links} funis={funis.map((f) => ({ ...f, ordem: Number(f.ordem) }))} />
    </>
  );
}
