"use client";

import { ShoppingCart, DollarSign, Clock, TrendingUp, AlertTriangle } from "lucide-react";
import { Alert, Card, CardContent, CardDescription, CardHeader, CardTitle, DonutGauge, MetricCard, StatusBadge } from "@/components/ui";
import type { Desempenho as Dados } from "@/lib/afiliado-desempenho";

function dinheiro(valor: number, moeda: string): string {
  try {
    return valor.toLocaleString("pt-BR", { style: "currency", currency: moeda || "BRL" });
  } catch {
    return `R$ ${valor.toFixed(2)}`;
  }
}

export function Desempenho({ dados }: { dados: Dados }) {
  const total = dados.vendas + dados.pendentes;
  const taxa = total > 0 ? Math.round((dados.vendas / total) * 100) : 0;

  return (
    <Card className="mb-4">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div className="grid gap-1">
          <CardTitle>Seu resultado</CardTitle>
          <CardDescription>Últimos 30 dias</CardDescription>
        </div>
        {dados.temCodigo && dados.ultimos7 > 0 ? (
          <StatusBadge estado="ok">{dados.ultimos7} nos últimos 7 dias</StatusBadge>
        ) : null}
      </CardHeader>
      <CardContent>
        {!dados.temCodigo ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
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
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              rotulo="Vendas aprovadas"
              valor={dados.vendas}
              icone={<ShoppingCart />}
              tom={dados.vendas > 0 ? "destaque" : "padrao"}
              detalhe={total > 0 ? `de ${total} cobranças` : "sem cobranças"}
            />
            <MetricCard
              rotulo="Comissão"
              valor={dinheiro(dados.comissao, dados.moeda)}
              icone={<DollarSign />}
              tom="destaque"
              detalhe={`Total vendido: ${dinheiro(dados.receita, dados.moeda)}`}
            />
            <MetricCard
              rotulo="Pendentes"
              valor={dados.pendentes}
              icone={<Clock />}
              tom={dados.pendentes > 0 ? "alerta" : "padrao"}
              detalhe="Boleto ou pix aguardando"
            />
            <MetricCard
              rotulo="Aprovação"
              valor={`${taxa}%`}
              icone={<TrendingUp />}
              detalhe={total > 0 ? `${dados.vendas} de ${total}` : "sem cobranças"}
              indicador={total > 0 ? (
                <DonutGauge valor={taxa} tamanho={56} espessura={6} tom={taxa >= 70 ? "ok" : taxa >= 40 ? "aviso" : "erro"} />
              ) : undefined}
            />
          </div>
        )}

        {dados.temCodigo && total === 0 ? (
          <p className="mt-4 mb-0 text-sm text-muted-foreground">
            Nenhuma venda atribuída nos últimos 30 dias. Divulgue o link de um produto e confira o teste de
            checkout antes de investir em tráfego.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
