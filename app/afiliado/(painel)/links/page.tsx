import { Breadcrumb, PageHeader  } from "@/components/ui";
import { AfiliadoLinks, TesteCheckout } from "@/components/AfiliadoDominios";
import { RoboTeste } from "@/components/RoboTeste";
import { sessaoAfiliado } from "@/lib/auth";
import { checkoutsDoAfiliado } from "@/lib/afiliado-checkouts";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AfiliadoLinksPage() {
  const s = await sessaoAfiliado();
  if (!s) return null;
  await garantirSchema();

  const { checkouts, funis } = await checkoutsDoAfiliado(s.afiliadoId, s.codigoDivulgacao);

  return (
    <>
      <Breadcrumb itens={[{ rotulo: "Início" }, { rotulo: "Links" }]} className="mb-3" />
      <PageHeader titulo="Links" descricao="Um link por produto, já com o seu código" />

      <AfiliadoLinks codigo={s.codigoDivulgacao} checkouts={checkouts} funisLiberados={funis.length} />

      <TesteCheckout
        funis={funis.map((f) => ({ id: f.id, nome: f.nome, base_url: f.base_url }))}
        codigo={s.codigoDivulgacao}
      />

      <RoboTeste
        funis={funis.map((f) => ({ id: f.id, nome: f.nome, base_url: f.base_url, idiomas: f.idiomas }))}
        codigo={s.codigoDivulgacao}
      />
    </>
  );
}
