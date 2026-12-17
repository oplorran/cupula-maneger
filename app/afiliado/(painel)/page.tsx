import { AfiliadoDominios, AfiliadoLinks, TesteCheckout } from "@/components/AfiliadoDominios";
import { sessaoAfiliado } from "@/lib/auth";
import { listarCheckoutLinks } from "@/lib/checkout-mapa";
import { decifrar } from "@/lib/cripto";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AfiliadoHome() {
  const s = await sessaoAfiliado();
  if (!s) return null;
  await garantirSchema();
  const af = await sql<{ id: number; codigo: string }>(`SELECT id, codigo FROM afiliados WHERE codigo = $1 LIMIT 1`, [s.codigo || ""]);
  const afiliado = af[0];
  const funis = await sql<{ id: string; nome: string; base_url: string }>(
    `SELECT id, nome, base_url FROM funis WHERE ativo = true ORDER BY ordem, nome`,
  );
  const rows = afiliado
    ? await sql<{
        id: number; host: string; funil: string; status: string; cupula_id: string | null;
        nameservers: string | null; dns: string | null; pixel_id: string | null; pixel_token: string | null;
        tiktok_pixel_id: string | null;
      }>(
        `SELECT id, host, funil, status, cupula_id, nameservers, dns, pixel_id, pixel_token, tiktok_pixel_id
           FROM afiliado_dominios WHERE afiliado_id = $1 ORDER BY id`,
        [afiliado.id],
      )
    : [];
  const checkouts = await listarCheckoutLinks();
  const baseUrl = process.env.CUPULA_SITE_SLUG
    ? `https://${process.env.CUPULA_SITE_SLUG}.cupulaserver.online`
    : "https://cupula-manager.cupulaserver.online";

  return (
    <>
      <div className="titulo-pagina">
        <div>
          <h1>Painel do afiliado</h1>
          <div className="sub">Domínios, pixels e links de checkout</div>
        </div>
      </div>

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
        }))}
        funis={funis}
      />

      <AfiliadoLinks codigo={s.codigo || ""} checkouts={checkouts} baseUrl={baseUrl} />

      <TesteCheckout funis={funis} />
    </>
  );
}
