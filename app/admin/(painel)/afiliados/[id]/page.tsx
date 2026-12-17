import Link from "next/link";
import { notFound } from "next/navigation";
import { AfiliadoCodigos, AfiliadoFunis } from "@/components/AdminForms";
import { buracos, ehUpsell, listarCodigos } from "@/lib/afiliado-codigos";
import { liberacoesDoAfiliado } from "@/lib/afiliado-funis";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";
import { plataformaDoLink } from "@/lib/plataforma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminAfiliadoPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await sessaoAdmin())) return null;
  await garantirSchema();
  const id = Number((await params).id);
  if (!id) notFound();

  const af = await sql<{
    id: number; nome: string | null; email: string; codigo: string; codigo_perfectpay: string | null; ativo: boolean;
  }>(`SELECT id, nome, email, codigo, codigo_perfectpay, ativo FROM afiliados WHERE id = $1 LIMIT 1`, [id]);
  if (!af[0]) notFound();

  const a = af[0];
  const [codigos, faltando, liberacoes] = await Promise.all([
    listarCodigos(id),
    buracos(id),
    liberacoesDoAfiliado(id),
  ]);

  // Slots que TÊM checkout cadastrado viram a grade completa: o que falta
  // aparece aqui como buraco, não como ausência silenciosa.
  const slots = await sql<{ funil: string; idioma: string; slot: string; link: string }>(
    `SELECT c.funil, c.idioma, c.produto AS slot, c.link
       FROM checkout_links c WHERE c.link <> '' ORDER BY c.funil, c.idioma, c.produto`,
  );
  return (
    <>
      <div className="titulo-pagina">
        <div>
          <h1>{a.nome || a.email}</h1>
          <div className="sub">
            {a.email} · Paggins <span className="mono">{a.codigo}</span>
            {a.codigo_perfectpay ? <> · PerfectPay <span className="mono">{a.codigo_perfectpay}</span></> : null}
          </div>
        </div>
        <Link className="btn" href="/admin/afiliados">Voltar</Link>
      </div>

      <AfiliadoFunis afiliadoId={Number(a.id)} funis={liberacoes} />

      <AfiliadoCodigos
        afiliadoId={Number(a.id)}
        codigos={codigos.map((c) => ({ ...c, id: Number(c.id), upsell: ehUpsell(c.slot) }))}
        buracos={faltando.map((b) => ({ ...b, upsell: ehUpsell(b.slot) }))}
        slots={slots.map((s) => ({
          ...s,
          upsell: ehUpsell(s.slot),
          plataforma: plataformaDoLink(s.link),
        }))}
      />
    </>
  );
}
