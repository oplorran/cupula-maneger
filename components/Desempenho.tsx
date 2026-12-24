"use client";

import { ShoppingCart, DollarSign, Clock, Percent, AlertTriangle } from "lucide-react";
import { ButtonLink, GraficoReceita, MetricCard } from "@/components/ui";
import type { Desempenho as Dados } from "@/lib/afiliado-desempenho";

function dinheiro(valor: number, moeda: string): string {
  try {
    return valor.toLocaleString("pt-BR", { style: "currency", currency: moeda || "BRL" });
  } catch {
    return `R$ ${valor.toFixed(2)}`;
  }
}

function textoVariacao(valor: number | null): string | undefined {
  if (valor === null) return undefined;
  return `${valor > 0 ? "+" : ""}${valor.toFixed(0)}%`;
}

function formatarDia(iso: string): string {
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");
}

export function Desempenho({
  dados,
  hrefVendas,
  periodoRotulo,
  umDia = false,
}: {
  dados: Dados;
  hrefVendas: string;
  periodoRotulo: string;
  umDia?: boolean;
}) {
  if (!dados.temCodigo) {
    return (
      <div className="mb-4 flex flex-col items-center gap-3 rounded-xl bg-card px-6 py-10 text-center shadow-xs ring-1 ring-foreground/10">
        <div className="grid size-12 place-items-center rounded-full bg-warning/10">
          <AlertTriangle className="size-6 text-warning" />
        </div>
        <div className="max-w-md">
          <p className="m-0 text-sm font-semibold">Nenhum código cadastrado</p>
          <p className="m-0 mt-1 text-sm text-muted-foreground">
            O produtor precisa liberar um funil e cadastrar o código de cada produto antes de os links
            valerem — até lá o checkout recusa a venda.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-4 grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 text-sm text-muted-foreground">Resultado de {periodoRotulo}</p>
        <ButtonLink variante="secondary" href={hrefVendas}>
          Ver vendas
        </ButtonLink>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          rotulo="Comissão"
          valor={dinheiro(dados.comissao, dados.moeda)}
          icone={<DollarSign />}
          tom="destaque"
          variacao={textoVariacao(dados.variacaoComissao)}
          tendencia={dados.variacaoComissao === null ? "neutro" : dados.variacaoComissao >= 0 ? "alta" : "baixa"}
          detalhe="vs período anterior"
        />
        <MetricCard
          rotulo="Vendas aprovadas"
          valor={dados.vendas}
          icone={<ShoppingCart />}
          variacao={textoVariacao(dados.variacaoVendas)}
          tendencia={dados.variacaoVendas === null ? "neutro" : dados.variacaoVendas >= 0 ? "alta" : "baixa"}
          detalhe="vs período anterior"
        />
        <MetricCard
          rotulo="Pendentes"
          valor={dados.pendentes}
          icone={<Clock />}
          tom={dados.pendentes > 0 ? "alerta" : "padrao"}
          detalhe="Aguardando pagamento"
        />
        <MetricCard
          rotulo="Ticket médio"
          valor={dinheiro(dados.ticket, dados.moeda)}
          icone={<Percent />}
          detalhe={`Total vendido: ${dinheiro(dados.receita, dados.moeda)}`}
        />
      </div>
      {umDia ? (
        <p className="m-0 text-sm text-muted-foreground">
          Comissão do dia: {dinheiro(dados.comissao, dados.moeda)}. A série diária aparece quando o período tem mais de um dia.
        </p>
      ) : (
        <div className="rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/10">
          <p className="m-0 mb-3 text-sm font-semibold">Comissão por dia</p>
          <GraficoReceita
            dados={dados.serie.map((s) => ({ rotulo: formatarDia(s.dia), valor: s.comissao }))}
            descricao={`Comissão por dia em ${periodoRotulo}`}
          />
        </div>
      )}
      {dados.vendas + dados.pendentes === 0 ? (
        <p className="m-0 text-sm text-muted-foreground">
          Nenhuma venda atribuída neste período. Divulgue o link de um produto e confira o teste de
          checkout antes de investir em tráfego.
        </p>
      ) : null}
    </div>
  );
}
