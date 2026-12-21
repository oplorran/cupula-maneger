import { PageHeader } from "@/components/ui";
import { RegrasDeNegocio } from "@/components/RegrasDeNegocio";
import { sessaoAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminRegrasPage() {
  if (!(await sessaoAdmin())) return null;

  return (
    <>
      <PageHeader
        titulo="Regras de Negócio"
        descricao="Mapeamento completo extraído do código-fonte — 103 regras em 9 domínios"
      />
      <RegrasDeNegocio />
    </>
  );
}
