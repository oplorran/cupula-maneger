import Link from "next/link";
import { notFound } from "next/navigation";
import { AfiliadoAtribuicao } from "@/components/AfiliadoAtribuicao";
import { AfiliadoDados } from "@/components/AdminForms";
import { Breadcrumb, ButtonLink, Mono, PageHeader, StatusBadge } from "@/components/ui";import { atribuicoesDoAfiliado } from "@/lib/afiliado-atribuicao";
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
      <Breadcrumb
        itens={[
          { rotulo: "Início", href: "/admin" },
          { rotulo: "Afiliados", href: "/admin/afiliados" },
          { rotulo: a.nome || a.email },
        ]}
        className="mb-3"
      />
      <PageHeader
        titulo={a.nome || a.email}
        descricao={a.email}
        meta={
          <>
            <span>
              identificação de divulgação <Mono>{a.codigo}</Mono>
            </span>
            {atribuidos ? <span>· {atribuidos} funil(is) atribuído(s)</span> : null}
            {pendentes ? <StatusBadge estado="aviso">{pendentes} produto(s) sem código</StatusBadge> : null}
          </>
        }
        acao={
          <ButtonLink href="/admin/afiliados" variante="secondary">
            Voltar
          </ButtonLink>
        }
      />

      <AfiliadoAtribuicao afiliadoId={Number(a.id)} funis={funis} />
      <AfiliadoDados afiliado={{ id: Number(a.id), nome: a.nome || "", email: a.email, ativo: a.ativo }} />
    </>
  );
}
