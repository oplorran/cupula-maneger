import Link from "next/link";

/** 404 das páginas que ficam fora dos painéis (funil, login, raiz). */
export default function NaoEncontrado() {
  return (
    <div className="min-h-screen bg-background p-6">
      <div className="mx-auto w-full max-w-[860px]">
        <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10">
          <h1>Endereço não encontrado</h1>
          <p className="m-0 mb-3 text-sm text-muted-foreground">
            O funil pode ter sido removido, renomeado ou o endereço foi digitado errado. Se você chegou
            aqui por um link de divulgação, peça um link novo ao afiliado.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-md border border-border bg-background px-2.5 text-sm font-medium text-foreground no-underline shadow-xs" href="/">Ir para o início</Link>
            <Link className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-md border border-border bg-background px-2.5 text-sm font-medium text-foreground no-underline shadow-xs" href="/admin">Área administrativa</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
