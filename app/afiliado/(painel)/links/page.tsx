import { Suspense } from "react";
import { PageHeader } from "@/components/ui";
import { AfiliadoPainelIdioma } from "@/components/AfiliadoPainelIdioma";
import { produtosDoAfiliado } from "@/lib/afiliado-produtos";
import { sessaoAfiliado } from "@/lib/auth";
import { sincronizarPendentesDoAfiliado } from "@/lib/dominio-status";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AfiliadoLinksPage() {
  const s = await sessaoAfiliado();
  if (!s) return null;
  await garantirSchema();
  try {
    await sincronizarPendentesDoAfiliado(s.afiliadoId);
  } catch {
    /* o card abre com o último status gravado */
  }

  const { cards, funis } = await produtosDoAfiliado(s.afiliadoId, s.codigoDivulgacao);

  return (
    <>
      <PageHeader titulo="Produtos" descricao="Prévia da entrada, pixel do produto e domínio próprio" />

      <Suspense fallback={null}>
        <AfiliadoPainelIdioma
          codigo={s.codigoDivulgacao}
          cards={cards}
          funis={funis}
        />
      </Suspense>
    </>
  );
}
