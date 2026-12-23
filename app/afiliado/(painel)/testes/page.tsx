import { Suspense } from "react";
import { PageHeader } from "@/components/ui";
import { AfiliadoPainelTestes } from "@/components/AfiliadoPainelTestes";
import { produtosDoAfiliado } from "@/lib/afiliado-produtos";
import { sessaoAfiliado } from "@/lib/auth";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AfiliadoTestesPage() {
  const s = await sessaoAfiliado();
  if (!s) return null;
  await garantirSchema();

  const { checkouts, funis } = await produtosDoAfiliado(s.afiliadoId, s.codigoDivulgacao);

  return (
    <>
      <PageHeader
        titulo="Testes"
        descricao="Confira checkout e pixel antes de divulgar. O teste não gera venda."
      />

      <Suspense fallback={null}>
        <AfiliadoPainelTestes
          codigo={s.codigoDivulgacao}
          checkouts={checkouts}
          funis={funis}
        />
      </Suspense>
    </>
  );
}
