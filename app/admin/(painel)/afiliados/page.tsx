import { PageHeader  } from "@/components/ui";
import { AfiliadosAdmin } from "@/components/AdminForms";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminAfiliadosPage() {
  if (!(await sessaoAdmin())) return null;
  await garantirSchema();
  const afiliados = await sql<{
    id: number; nome: string | null; email: string; ativo: boolean; dominios: number; codigos: number; funis: number;
  }>(
    `SELECT a.id, a.nome, a.email, a.ativo,
            (SELECT count(*) FROM afiliado_dominios d WHERE d.afiliado_id = a.id)::int AS dominios,
            (SELECT count(*) FROM afiliado_codigos c WHERE c.afiliado_id = a.id AND c.slot <> '')::int AS codigos,
            (SELECT count(*) FROM afiliado_funis f WHERE f.afiliado_id = a.id AND f.liberado = true)::int AS funis
       FROM afiliados a ORDER BY a.criado_em DESC`,
  );
  return (
    <>
      <PageHeader titulo="Afiliados" descricao="Gerencie seus afiliados e libere produtos" />
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl bg-muted/50 px-4 py-3 text-sm ring-1 ring-foreground/5">
        <span className="font-medium text-foreground">Como funciona:</span>
        <span className="rounded-md bg-background px-2 py-0.5 text-muted-foreground ring-1 ring-foreground/10">1. Cadastre funil e produtos</span>
        <span className="text-muted-foreground">→</span>
        <span className="rounded-md bg-background px-2 py-0.5 text-muted-foreground ring-1 ring-foreground/10">2. Cadastre o afiliado</span>
        <span className="text-muted-foreground">→</span>
        <span className="rounded-md bg-background px-2 py-0.5 text-muted-foreground ring-1 ring-foreground/10">3. Atribua funil e códigos</span>
        <span className="text-muted-foreground">→</span>
        <span className="rounded-md bg-background px-2 py-0.5 text-muted-foreground ring-1 ring-foreground/10">4. Link pronto no painel</span>
      </div>
      <AfiliadosAdmin afiliados={afiliados.map((a) => ({ ...a, id: Number(a.id) }))} />
    </>
  );
}
