import { Alert, Card, MetricCard, StatusBadge } from "@/components/ui";
import type { Desempenho as Dados } from "@/lib/afiliado-desempenho";

/**
 * Resultado do afiliado nos últimos 30 dias.
 *
 * Fica no topo porque é a primeira pergunta de quem divulga. Antes o painel só
 * listava links: o afiliado divulgava sem saber se convertia e cobrava o
 * produtor por fora para ter o número.
 *
 * O tom é deliberadamente neutro no zero — "sem venda" não é erro, é o começo.
 * A exceção é `sem código`, que é bloqueio real: com produto sem código o
 * checkout responde 409 e a venda não acontece.
 */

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
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Seu resultado</h2>
          <p className="m-0 text-sm text-muted-foreground">Últimos 30 dias</p>
        </div>
        {dados.temCodigo && dados.ultimos7 > 0 ? (
          <StatusBadge estado="ok">{dados.ultimos7} nos últimos 7 dias</StatusBadge>
        ) : null}
      </div>

      {!dados.temCodigo ? (
        <Alert tom="aviso">
          Nenhum código cadastrado ainda. O produtor precisa liberar um funil e cadastrar o código de cada
          produto antes de os links valerem — até lá o checkout recusa a venda.
        </Alert>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard rotulo="Vendas aprovadas" valor={dados.vendas} />
            <MetricCard rotulo="Comissão" valor={dinheiro(dados.comissao, dados.moeda)} detalhe={`Total vendido: ${dinheiro(dados.receita, dados.moeda)}`} />
            <MetricCard rotulo="Pendentes" valor={dados.pendentes} detalhe="Boleto ou pix aguardando" />
            <MetricCard
              rotulo="Aprovação"
              valor={`${taxa}%`}
              detalhe={total > 0 ? `${dados.vendas} de ${total} cobranças` : "sem cobranças"}
            />
          </div>

          {total === 0 ? (
            <p className="mt-3 mb-0 text-sm text-muted-foreground">
              Nenhuma venda atribuída a você nos últimos 30 dias. Divulgue o link de um produto abaixo e
              confira o teste de checkout antes de investir em tráfego.
            </p>
          ) : null}
        </>
      )}
    </Card>
  );
}
