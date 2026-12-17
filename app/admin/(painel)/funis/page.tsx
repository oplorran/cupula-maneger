import { FunisAdmin } from "@/components/AdminForms";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminFunisPage() {
  if (!(await sessaoAdmin())) return null;
  await garantirSchema();
  const funis = await sql<{ id: string; nome: string; projeto: string; site_cupula: string | null; base_url: string; ativo: boolean; ordem: number; idiomas: string }>(
    `SELECT id, nome, projeto, site_cupula, base_url, ativo, ordem, idiomas FROM funis ORDER BY ordem, nome`,
  );
  return (
    <>
      <div className="titulo-pagina">
        <div>
          <h1>Funis</h1>
          <div className="sub">
            Catálogo de funis. O manager não cria site: cadastre o site na Cúpula e aponte aqui (id = FUNNEL_FUNIL_ID).
          </div>
        </div>
      </div>
      <FunisAdmin funis={funis.map((f) => ({ ...f, ordem: Number(f.ordem) }))} />
    </>
  );
}
