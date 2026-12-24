import { ConquistasAdmin } from "@/components/ConquistasAdmin";
import { PageHeader } from "@/components/ui";
import { sessaoAdmin } from "@/lib/auth";
import { desafiosPorAfiliado, listarDesafiosCatalogo, listarMarcosCatalogo } from "@/lib/conquistas";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminConquistasPage() {
  if (!(await sessaoAdmin())) return null;
  await garantirSchema();
  const [linhas, marcos, desafios, funis] = await Promise.all([
    desafiosPorAfiliado(),
    listarMarcosCatalogo(),
    listarDesafiosCatalogo(),
    sql<{ id: string; nome: string }>(`SELECT id, nome FROM funis ORDER BY ordem, nome`),
  ]);

  return (
    <>
      <PageHeader
        titulo="Conquistas"
        descricao="Desafios por afiliado e catálogo de marcos e desafios. O valor é a comissão das vendas pagas."
      />
      <ConquistasAdmin linhas={linhas} marcos={marcos} desafios={desafios} funis={funis} />
    </>
  );
}
