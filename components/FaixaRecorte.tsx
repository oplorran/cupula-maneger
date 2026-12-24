import { Progress } from "@/components/ui";
import type { FatiaContagem } from "@/lib/recortes-periodo";

function dinheiro(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function FaixaTotais({
  itens,
}: {
  itens: { rotulo: string; valor: string }[];
}) {
  return (
    <dl className="mb-4 grid gap-3 rounded-xl bg-card px-4 py-3 shadow-xs ring-1 ring-foreground/10 sm:grid-cols-2 lg:grid-cols-4">
      {itens.map((item) => (
        <div key={item.rotulo} className="grid gap-0.5">
          <dt className="text-xs text-muted-foreground">{item.rotulo}</dt>
          <dd className="m-0 text-sm font-semibold tabular-nums">{item.valor}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ListaRecorte({
  titulo,
  fatias,
  vazio = "Sem dados neste período.",
}: {
  titulo: string;
  fatias: FatiaContagem[];
  vazio?: string;
}) {
  const maior = Math.max(...fatias.map((f) => f.valor || f.vendas), 1);
  return (
    <div className="grid gap-3">
      <h3 className="m-0 text-sm font-semibold">{titulo}</h3>
      {fatias.length === 0 ? (
        <p className="m-0 text-sm text-muted-foreground">{vazio}</p>
      ) : (
        <ul className="m-0 grid list-none gap-2.5 p-0">
          {fatias.map((f) => (
            <li key={f.chave} className="grid gap-1">
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-sm">{f.rotulo}</span>
                <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                  {f.vendas} · {dinheiro(f.valor)}
                </span>
              </div>
              <Progress valor={((f.valor || f.vendas) / maior) * 100} tom="marca" className="[&>div]:bg-chart-1" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
