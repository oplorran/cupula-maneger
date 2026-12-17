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
    id: number; nome: string | null; email: string; codigo: string; codigo_perfectpay: string | null; ativo: boolean; dominios: number;
  }>(
    `SELECT a.id, a.nome, a.email, a.codigo, a.codigo_perfectpay, a.ativo,
            (SELECT count(*) FROM afiliado_dominios d WHERE d.afiliado_id = a.id)::int AS dominios
       FROM afiliados a ORDER BY a.criado_em DESC`,
  );
  return (
    <>
      <div className="titulo-pagina">
        <div>
          <h1>Afiliados</h1>
          <div className="sub">Programa de afiliados — código Paggins e código PerfectPay</div>
        </div>
      </div>
      <AfiliadosAdmin afiliados={afiliados.map((a) => ({ ...a, id: Number(a.id) }))} />
    </>
  );
}
