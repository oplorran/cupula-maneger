import Link from "next/link";
import { notFound } from "next/navigation";
import { AfiliadoAtribuicao } from "@/components/AfiliadoAtribuicao";
import { AfiliadoDados } from "@/components/AdminForms";
import { atribuicoesDoAfiliado } from "@/lib/afiliado-atribuicao";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminAfiliadoPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await sessaoAdmin())) return null;
  await garantirSchema();
  const id = Number((await params).id);
  if (!id) notFound();

  const af = await sql<{
    id: number; nome: string | null; email: string; codigo: string; ativo: boolean;
  }>(`SELECT id, nome, email, codigo, ativo FROM afiliados WHERE id = $1 LIMIT 1`, [id]);
  if (!af[0]) notFound();
  const a = af[0];

  const funis = await atribuicoesDoAfiliado(id);
  const atribuidos = funis.filter((f) => f.liberado).length;
  const pendentes = funis.filter((f) => f.liberado).reduce((s, f) => s + f.faltando, 0);

  return (
    <>
      <div className="titulo-pagina">
        <div>
          <h1>{a.nome || a.email}</h1>
          <div className="sub">
            {a.email} · identificação de divulgação <span className="mono">{a.codigo}</span>
            {atribuidos ? <> · {atribuidos} funil(is) atribuído(s)</> : null}
            {pendentes ? <> · <span className="selo aviso">{pendentes} produto(s) sem código</span></> : null}
          </div>
        </div>
        <Link className="btn" href="/admin/afiliados">Voltar</Link>
      </div>

      <AfiliadoAtribuicao afiliadoId={Number(a.id)} funis={funis} />
      <AfiliadoDados afiliado={{ id: Number(a.id), nome: a.nome || "", email: a.email, ativo: a.ativo }} />
    </>
  );
}
