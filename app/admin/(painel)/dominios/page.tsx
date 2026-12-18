import { DominiosSistemaAdmin } from "@/components/AdminForms";
import { Breadcrumb, PageHeader  } from "@/components/ui";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminDominiosPage() {
  if (!(await sessaoAdmin())) return null;
  await garantirSchema();
  const rows = await sql<{
    id: number; host: string; status: string; cupula_id: string | null; nameservers: string | null; dns: string | null;
    pixel_id: string | null; pixel_token_salvo: boolean; funil: string | null; para_afiliados: boolean;
  }>(
    `SELECT id, host, status, cupula_id, nameservers, dns, pixel_id,
            (pixel_token IS NOT NULL AND pixel_token <> '') AS pixel_token_salvo, funil, para_afiliados
       FROM dominios_sistema ORDER BY id`,
  );
  const funis = await sql<{ id: string; nome: string; projeto: string; site_cupula: string | null; base_url: string; ativo: boolean; ordem: number; idiomas: string }>(
    `SELECT id, nome, projeto, site_cupula, base_url, ativo, ordem, idiomas FROM funis ORDER BY ordem, nome`,
  );
  const dominios = rows.map((r) => ({
    id: Number(r.id),
    host: r.host,
    status: r.status || "pendente",
    cupulaId: r.cupula_id || "",
    nameservers: String(r.nameservers || "").split(/\n+/).filter(Boolean),
    dns: r.dns || "",
    pixelId: r.pixel_id || "",
    pixelTokenSalvo: Boolean(r.pixel_token_salvo),
    funil: r.funil || "",
    paraAfiliados: Boolean(r.para_afiliados),
  }));
  return (
    <>
      <Breadcrumb itens={[{ rotulo: "Início" }, { rotulo: "Domínios" }]} className="mb-3" />
      <PageHeader titulo="Domínios do sistema" descricao="Domínios do produtor apontados para a Cúpula via MCP (CS-012)" />
      <DominiosSistemaAdmin dominios={dominios} funis={funis.map((f) => ({ ...f, ordem: Number(f.ordem) }))} />
    </>
  );
}
