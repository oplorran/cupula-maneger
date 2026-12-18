import { Breadcrumb, PageHeader  } from "@/components/ui";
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
      <Breadcrumb itens={[{ rotulo: "Início" }, { rotulo: "Afiliados" }]} className="mb-3" />
      <PageHeader titulo="Afiliados" descricao="Cadastro sem código — o código pertence ao checkout de cada produto" />
      <div className="fluxo">
        <b>Como funciona:</b>
        <span className="passo">1. Cadastre o funil e os produtos</span>
        <span>→</span>
        <span className="passo">2. Cadastre o afiliado</span>
        <span>→</span>
        <span className="passo">3. Abra o afiliado e atribua o funil com os códigos</span>
        <span>→</span>
        <span className="passo">4. O link sai pronto no painel dele</span>
      </div>
      <AfiliadosAdmin afiliados={afiliados.map((a) => ({ ...a, id: Number(a.id) }))} />
    </>
  );
}
