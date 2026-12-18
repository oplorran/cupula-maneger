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
    <section className="cartao" aria-labelledby="desempenho-titulo">
      <div className="cabecalho-secao">
        <div>
          <h2 id="desempenho-titulo">Seu resultado</h2>
          <p className="dica">Últimos 30 dias</p>
        </div>
        {dados.temCodigo && dados.ultimos7 > 0 ? (
          <span className="selo ok">{dados.ultimos7} nos últimos 7 dias</span>
        ) : null}
      </div>

      {!dados.temCodigo ? (
        <div className="alerta aviso">
          Nenhum código cadastrado ainda. O produtor precisa liberar um funil e cadastrar o código de cada
          produto antes de os links valerem — até lá o checkout recusa a venda.
        </div>
      ) : (
        <>
          {/* Números como lista de definição: leitor de tela anuncia o rótulo
              junto do valor, e no mobile cada item quebra linha sem virar tabela. */}
          <dl className="indicadores">
            <div>
              <dt>Vendas aprovadas</dt>
              <dd>{dados.vendas}</dd>
            </div>
            <div>
              <dt>Comissão</dt>
              <dd>{dinheiro(dados.comissao, dados.moeda)}</dd>
              <span className="dica">Total vendido: {dinheiro(dados.receita, dados.moeda)}</span>
            </div>
            <div>
              <dt>Pendentes</dt>
              <dd>{dados.pendentes}</dd>
              <span className="dica">Boleto ou pix aguardando</span>
            </div>
            <div>
              <dt>Aprovação</dt>
              <dd>{taxa}%</dd>
              <span className="dica">{total > 0 ? `${dados.vendas} de ${total} cobranças` : "sem cobranças"}</span>
            </div>
          </dl>

          {total === 0 ? (
            <p className="dica" style={{ marginTop: 12 }}>
              Nenhuma venda atribuída a você nos últimos 30 dias. Divulgue o link de um produto abaixo e
              confira o teste de checkout antes de investir em tráfego.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
