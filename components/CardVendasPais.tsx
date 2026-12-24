import { ChevronDown, ChevronUp } from "lucide-react";
import { GloboVendas } from "@/components/GloboVendas";
import { EmptyState, Progress } from "@/components/ui";
import type { AnaliseVendasPais } from "@/lib/analise-pais";

function dinheiro(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function percentual(valor: number): string {
  return `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`;
}

type Props = {
  analise: AnaliseVendasPais;
  periodoRotulo: string;
  semCodigo?: boolean;
};

export function CardVendasPais({ analise, periodoRotulo, semCodigo = false }: Props) {
  const variacao = analise.variacao;
  const tendencia = variacao === null ? "neutro" : variacao >= 0 ? "ok" : "erro";

  return (
    <section className="mb-8" aria-labelledby="vendas-por-pais">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <h2 id="vendas-por-pais" className="m-0 text-base font-semibold">
            Vendas por país
          </h2>
          <p className="m-0 text-sm text-muted-foreground">Receita das vendas pagas · {periodoRotulo}</p>
        </div>
        {variacao !== null ? (
          <span className={`inline-flex items-center gap-1 text-sm font-medium ${tendencia === "ok" ? "text-success" : "text-destructive"}`}>
            {variacao >= 0 ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
            {variacao > 0 ? "+" : ""}
            {variacao.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%
          </span>
        ) : null}
      </div>

      {semCodigo ? (
        <EmptyState
          titulo="Nenhum código cadastrado"
          descricao="Sem código o checkout recusa a venda e não há país para analisar."
        />
      ) : analise.vazio ? (
        <EmptyState
          titulo="Sem vendas pagas neste período"
          descricao="Quando houver venda paga neste intervalo, o país do comprador aparece aqui."
        />
      ) : (
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(280px,480px)_1fr]">
          <GloboVendas marcadores={analise.marcadores} className="order-1 mx-auto w-full max-w-[480px]" />
          <div className="order-2 grid gap-5">
            <p className="m-0 text-sm text-muted-foreground">
              {dinheiro(analise.totalValor)} · {analise.totalVendas === 1 ? "1 venda paga" : `${analise.totalVendas} vendas pagas`}
            </p>
            <ol className="m-0 grid list-none gap-3 p-0">
              <li className="hidden grid-cols-[1fr_auto_7.5rem] gap-3 text-xs text-muted-foreground sm:grid">
                <span>País</span>
                <span className="text-right">Valor</span>
                <span>Participação</span>
              </li>
              {analise.fatias.map((fatia) => (
                <li key={fatia.chave} className="grid gap-1.5">
                  <div className="grid grid-cols-[1fr_auto] items-baseline gap-3 sm:grid-cols-[1fr_auto_7.5rem]">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-[10px] font-semibold text-foreground">
                        {fatia.chave === "OUTROS" || fatia.chave === "SEM_PAIS" ? "··" : fatia.chave}
                      </span>
                      <span className="truncate text-sm font-medium">{fatia.nome}</span>
                    </span>
                    <span className="text-right text-sm font-medium tabular-nums">{dinheiro(fatia.valor)}</span>
                    <span className="hidden text-sm tabular-nums text-muted-foreground sm:block">
                      {percentual(fatia.participacao)}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 sm:pl-9">
                    <Progress
                      valor={fatia.participacao}
                      tom="marca"
                      papel="progressbar"
                      rotulo={`${fatia.nome}: ${percentual(fatia.participacao)} do total`}
                      className="[&>div]:bg-chart-1"
                    />
                    <span className="w-12 shrink-0 text-right text-xs tabular-nums text-muted-foreground sm:hidden">
                      {percentual(fatia.participacao)}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </section>
  );
}
