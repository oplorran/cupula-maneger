import { notFound } from "next/navigation";
import { AfiliadoAtribuicao } from "@/components/AfiliadoAtribuicao";
import { AfiliadoDados } from "@/components/AdminForms";
import { DesafiosDoAfiliado } from "@/components/DesafiosDoAfiliado";
import { ButtonLink, Mono, PageHeader, StatusBadge } from "@/components/ui";
import { useRotuloTrilha } from "@/components/ui/trilha-contexto";
import { RotuloTrilha } from "@/components/ui/rotulo-trilha";
import { atribuicoesDoAfiliado } from "@/lib/afiliado-atribuicao";
import { sessaoAdmin } from "@/lib/auth";
import { desafiosDoAfiliadoAdmin } from "@/lib/conquistas";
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
  const desafios = await desafiosDoAfiliadoAdmin(id);

  return <ConteudoAfiliado a={a} atribuidos={atribuidos} pendentes={pendentes} funis={funis} desafios={desafios} />;
}

/** separado porque `useRotuloTrilha` é hook e a página é async */
function ConteudoAfiliado({
  a,
  atribuidos,
  pendentes,
  funis,
  desafios,
}: {
  a: { id: number; nome: string | null; email: string; codigo: string; ativo: boolean };
  atribuidos: number;
  pendentes: number;
  funis: Awaited<ReturnType<typeof atribuicoesDoAfiliado>>;
  desafios: Awaited<ReturnType<typeof desafiosDoAfiliadoAdmin>>;
}) {
  return (
    <>
      <RotuloTrilha rotulo={a.nome || a.email} />
      <PageHeader
        titulo={a.nome || a.email}
        descricao={a.email}
        meta={
          <>
            <span>
              identificação de divulgação <Mono>{a.codigo}</Mono>
            </span>
            <StatusBadge estado={a.ativo ? "ok" : "neutro"}>{a.ativo ? "ativo" : "desativado"}</StatusBadge>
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
      <DesafiosDoAfiliado linhas={desafios} />
      <AfiliadoDados afiliado={{ id: Number(a.id), nome: a.nome || "", email: a.email, ativo: a.ativo }} />
    </>
  );
}
