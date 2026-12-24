import { PageHeader  } from "@/components/ui";
import { AfiliadoDominios } from "@/components/AfiliadoDominios";
import { sessaoAfiliado } from "@/lib/auth";
import { funisDoAfiliado } from "@/lib/afiliado-funis";
import { decifrar } from "@/lib/cripto";
import { sql } from "@/lib/db";
import { sincronizarPendentesDoAfiliado } from "@/lib/dominio-status";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Domínios e pixels do afiliado.
 *
 * Só os funis LIBERADOS aparecem no seletor: registrar domínio para funil não
 * liberado gerava domínio que o gateway barra.
 */
export default async function AfiliadoDominiosPage() {
  const s = await sessaoAfiliado();
  if (!s) return null;
  await garantirSchema();
  try {
    await sincronizarPendentesDoAfiliado(s.afiliadoId);
  } catch {
    /* a lista abre com o último status gravado */
  }

  const funis = await funisDoAfiliado(s.afiliadoId);
  const rows = await sql<{
    id: number; host: string; funil: string; status: string; cupula_id: string | null;
    nameservers: string | null; dns: string | null; pixel_id: string | null; pixel_token: string | null;
    tiktok_pixel_id: string | null; tiktok_token: string | null;
  }>(
    `SELECT id, host, funil, status, cupula_id, nameservers, dns, pixel_id, pixel_token, tiktok_pixel_id, tiktok_token
       FROM afiliado_dominios WHERE afiliado_id = $1 ORDER BY id`,
    [s.afiliadoId],
  );

  return (
    <>
      <PageHeader titulo="Domínios" descricao="Inventário dos seus domínios. O pixel da Meta fica no produto; aqui o domínio só aponta o funil." />

      <AfiliadoDominios
        dominios={rows.map((r) => ({
          id: Number(r.id),
          host: r.host,
          funil: r.funil,
          status: r.status || "pendente",
          cupulaId: r.cupula_id || "",
          nameservers: String(r.nameservers || "").split(/\n+/).filter(Boolean),
          dns: r.dns || "",
          pixelId: r.pixel_id || "",
          pixelTokenSalvo: Boolean(decifrar(r.pixel_token || "")),
          tiktokId: r.tiktok_pixel_id || "",
          tiktokTokenSalvo: Boolean(decifrar(r.tiktok_token || "")),
        }))}
        funis={funis.map((f) => ({ id: f.id, nome: f.nome, base_url: f.base_url }))}
      />
    </>
  );
}
