import { UsuariosAdmin } from "@/components/UsuariosAdmin";
import { PageHeader } from "@/components/ui";
import { sessaoAdmin } from "@/lib/auth";
import { garantirSchema } from "@/lib/schema";
import { listarAdmins } from "@/lib/usuarios-admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminUsuariosPage() {
  const sessao = await sessaoAdmin();
  if (!sessao) return null;
  await garantirSchema();
  const admins = await listarAdmins();
  return (
    <>
      <PageHeader
        titulo="Administradores"
        descricao="Quem entra no painel administrativo. Afiliados continuam em Cadastros → Afiliados."
      />
      <UsuariosAdmin admins={admins} operadorId={sessao.usuarioId} />
    </>
  );
}
