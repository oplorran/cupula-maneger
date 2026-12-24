import { ConquistasAfiliado } from "@/components/ConquistasAfiliado";
import { PageHeader } from "@/components/ui";
import { sessaoAfiliado } from "@/lib/auth";
import { conquistasDoAfiliado } from "@/lib/conquistas";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AfiliadoConquistasPage() {
  const s = await sessaoAfiliado();
  if (!s) return null;
  await garantirSchema();
  const painel = await conquistasDoAfiliado(s.afiliadoId);

  return (
    <>
      <PageHeader
        titulo="Conquistas"
        descricao="Marcos e desafios da sua comissão. Semana de segunda a domingo e mês civil, horário de Brasília."
        meta={
          painel.temCodigo ? (
            <>
              <span>{painel.cumpridas.length} cumprido(s)</span>
              <span>· {painel.proximas.length} próximo(s)</span>
            </>
          ) : null
        }
      />
      <ConquistasAfiliado painel={painel} />
    </>
  );
}
