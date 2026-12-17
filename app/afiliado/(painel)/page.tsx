import { AfiliadoDominios, AfiliadoLinks, TesteCheckout } from "@/components/AfiliadoDominios";
import { linkDoProduto } from "@/lib/link-produto";
import { sessaoAfiliado } from "@/lib/auth";
import { funisDoAfiliado, linkDeEntrada } from "@/lib/afiliado-funis";
import { listarCheckoutLinks } from "@/lib/checkout-mapa";
import { decifrar } from "@/lib/cripto";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";
import { plataformaDoLink } from "@/lib/plataforma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AfiliadoHome() {
  const s = await sessaoAfiliado();
  if (!s) return null;
  await garantirSchema();
  const afiliadoId = s.afiliadoId;

  const funis = await funisDoAfiliado(afiliadoId);
  const liberados = new Set(funis.map((f) => f.id));

  const rows = await sql<{
    id: number; host: string; funil: string; status: string; cupula_id: string | null;
    nameservers: string | null; dns: string | null; pixel_id: string | null; pixel_token: string | null;
    tiktok_pixel_id: string | null;
  }>(
    `SELECT id, host, funil, status, cupula_id, nameservers, dns, pixel_id, pixel_token, tiktok_pixel_id
       FROM afiliado_dominios WHERE afiliado_id = $1 ORDER BY id`,
    [afiliadoId],
  );

  // O código é do produto: aqui ele é juntado ao checkout para o afiliado
  // receber o link já pronto, sem precisar cruzar duas telas.
  const codigos = await sql<{ funil: string; idioma: string; slot: string; codigo: string }>(
    `SELECT funil, idioma, slot, codigo FROM afiliado_codigos WHERE afiliado_id = $1 AND slot <> ''`,
    [afiliadoId],
  );
  const mapaCodigo = new Map(codigos.map((c) => [`${c.funil}|${c.idioma}|${c.slot}`, c.codigo]));

  const checkouts = (await listarCheckoutLinks())
    .filter((c) => liberados.has(c.funil))
    .map((c) => {
      const funil = funis.find((f) => f.id === c.funil);
      const codigo = mapaCodigo.get(`${c.funil}|${c.idioma}|${c.produto}`) || "";
      return {
        funil: c.funil,
        funilNome: funil?.nome || c.funil,
        idioma: c.idioma,
        produto: c.produto,
        plataforma: plataformaDoLink(c.link),
        parametro: c.parametro,
        codigo,
        link: linkDoProduto(
          funil?.base_url || "",
          { idioma: c.idioma, slot: c.produto, plataforma: plataformaDoLink(c.link), link: c.link },
          codigo,
        ),
        entrada: funil ? linkDeEntrada(funil.base_url, c.idioma, s.codigoDivulgacao) : "",
      };
    });

  return (
    <>
      <div className="titulo-pagina">
        <div>
          <h1>Painel do afiliado</h1>
          <div className="sub">Seus links prontos, domínios e pixels</div>
        </div>
      </div>

      <AfiliadoLinks codigo={s.codigoDivulgacao} checkouts={checkouts} funisLiberados={funis.length} />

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
        funis={funis.map((f) => ({ id: f.id, nome: f.nome, base_url: f.base_url }))}
      />

      <TesteCheckout funis={funis.map((f) => ({ id: f.id, nome: f.nome, base_url: f.base_url }))} codigo={s.codigoDivulgacao} />
    </>
  );
}
