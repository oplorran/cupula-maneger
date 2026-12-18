import { Breadcrumb, PageHeader  } from "@/components/ui";
import { PixelsProdutorAdmin } from "@/components/AdminForms";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { decifrar } from "@/lib/cripto";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminPixelsPage() {
  if (!(await sessaoAdmin())) return null;
  await garantirSchema();
  const rows = await sql<{ funil: string; idioma: string; pixel_id: string; pixel_token: string; nome: string | null }>(
    `SELECT funil, idioma, pixel_id, pixel_token, nome FROM pixel_produtor ORDER BY funil, idioma`,
  );
  const funis = await sql<{ id: string; nome: string; projeto: string; site_cupula: string | null; base_url: string; ativo: boolean; ordem: number; idiomas: string }>(
    `SELECT id, nome, projeto, site_cupula, base_url, ativo, ordem, idiomas FROM funis ORDER BY ordem, nome`,
  );
  return (
    <>
      <Breadcrumb itens={[{ rotulo: "Início" }, { rotulo: "Pixels do produtor" }]} className="mb-3" />
      <PageHeader titulo="Pixels do produtor" descricao="Fallback de Pixel/Token por funil e idioma quando o domínio não tem configuração própria" />
      <PixelsProdutorAdmin
        pixels={rows.map((r) => ({
          funil: r.funil,
          idioma: r.idioma,
          pixelId: r.pixel_id,
          temToken: Boolean(decifrar(r.pixel_token || "")),
          nome: r.nome || "",
        }))}
        funis={funis.map((f) => ({ ...f, ordem: Number(f.ordem) }))}
      />
    </>
  );
}
