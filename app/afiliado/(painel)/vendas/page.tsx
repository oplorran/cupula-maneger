import { SeletorPeriodo } from "@/components/SeletorPeriodo";
import { FaixaTotais, ListaRecorte } from "@/components/FaixaRecorte";
import { Card, CardContent, EmptyState, PageHeader } from "@/components/ui";
import { TabelaVendas } from "@/components/TabelaVendas";
import { sessaoAfiliado } from "@/lib/auth";
import { desempenhoDoAfiliado } from "@/lib/afiliado-desempenho";
import { codigosDoAfiliado, listarVendas, produtosDasVendas, vendaParaAfiliado } from "@/lib/consulta-vendas";
import { lerPeriodoPagina, mensagemErroPeriodo } from "@/lib/periodo-vendas";
import { recorteVendasAfiliado } from "@/lib/recortes-periodo";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function dinheiro(valor: number, moeda: string): string {
  try {
    return valor.toLocaleString("pt-BR", { style: "currency", currency: moeda || "BRL" });
  } catch {
    return `R$ ${valor.toFixed(2)}`;
  }
}

export default async function AfiliadoVendasPage({
  searchParams,
}: {
  searchParams: Promise<{ de?: string; ate?: string }>;
}) {
  const s = await sessaoAfiliado();
  if (!s) return null;
  await garantirSchema();
  const leitura = lerPeriodoPagina(await searchParams);
  const periodo = leitura.periodo;

  const codigos = await codigosDoAfiliado(s.afiliadoId);
  const [{ vendas }, produtos, desempenho, recorte] = await Promise.all([
    listarVendas({ codigos, de: periodo.de, ate: periodo.ate }),
    produtosDasVendas(codigos),
    desempenhoDoAfiliado(s.afiliadoId, periodo),
    recorteVendasAfiliado(codigos, periodo),
  ]);

  return (
    <>
      <PageHeader
        titulo="Vendas"
        descricao="Pedidos atribuídos aos seus códigos"
      />

      <SeletorPeriodo
        key={`${periodo.de}-${periodo.ate}-${leitura.erro || ""}`}
        periodo={periodo}
        erro={mensagemErroPeriodo(leitura.erro)}
      />

      {desempenho.temCodigo ? (
        <FaixaTotais
          itens={[
            { rotulo: "Comissão", valor: dinheiro(desempenho.comissao, desempenho.moeda) },
            { rotulo: "Vendas aprovadas", valor: String(desempenho.vendas) },
            { rotulo: "Pendentes", valor: String(desempenho.pendentes) },
            { rotulo: "Ticket médio", valor: dinheiro(desempenho.ticket, desempenho.moeda) },
          ]}
        />
      ) : null}

      {desempenho.temCodigo ? (
        <div className="mb-4 grid gap-4 lg:grid-cols-2">
          <Card>
            <CardContent>
              <ListaRecorte titulo="Por status" fatias={recorte.status} />
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <ListaRecorte titulo="Por produto" fatias={recorte.produtos} />
            </CardContent>
          </Card>
        </div>
      ) : null}

      {!codigos.length ? (
        <EmptyState
          variante="pagina"
          titulo="Nenhum código cadastrado"
          descricao="O produtor precisa cadastrar o código de cada produto. Sem código o checkout recusa a venda e nada aparece aqui."
        />
      ) : (
        <TabelaVendas
          key={`${periodo.de}-${periodo.ate}`}
          vendas={vendas.map(vendaParaAfiliado)}
          produtos={produtos}
          modo="afiliado"
          de={periodo.de}
          ate={periodo.ate}
        />
      )}
    </>
  );
}
