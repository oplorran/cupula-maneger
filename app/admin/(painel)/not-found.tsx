import Link from "next/link";

/**
 * 404 do painel admin.
 *
 * O `notFound()` de afiliado inexistente caía no 404 padrão do Next, fora do
 * layout: o admin perdia o menu e ficava sem caminho de volta.
 */
export default function NaoEncontradoAdmin() {
  return (
    <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10">
      <h1>Não encontrado</h1>
      <p className="m-0 mb-3 text-sm text-muted-foreground">
        O registro existe? Pode ter sido removido, ou o endereço está com o identificador errado.
      </p>
      <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
        <Link className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-md bg-primary px-2.5 text-sm font-medium text-primary-foreground no-underline shadow-xs" href="/admin/afiliados">Ver afiliados</Link>
        <Link className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-md border border-border bg-background px-2.5 text-sm font-medium text-foreground no-underline shadow-xs" href="/admin/funis">Ver funis</Link>
      </div>
    </div>
  );
}
