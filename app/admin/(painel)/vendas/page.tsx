import { SeletorPeriodo } from "@/components/SeletorPeriodo";
import { FaixaTotais, ListaRecorte } from "@/components/FaixaRecorte";
import { Card, CardContent, PageHeader } from "@/components/ui";
import { TabelaVendas, type EventoCapi } from "@/components/TabelaVendas";
import { sessaoAdmin } from "@/lib/auth";
import { eventosDasVendas, listarVendas, produtosDasVendas } from "@/lib/consulta-vendas";
import { sql } from "@/lib/db";
import { kpisAdminDoPeriodo } from "@/lib/kpis-periodo";
import { lerPeriodoPagina, mensagemErroPeriodo } from "@/lib/periodo-vendas";
import { recorteVendasAdmin } from "@/lib/recortes-periodo";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function dinheiro(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default async function AdminVendasPage({
  searchParams,
}: {
  searchParams: Promise<{ de?: string; ate?: string }>;
}) {
  if (!(await sessaoAdmin())) return null;
  await garantirSchema();
  const leitura = lerPeriodoPagina(await searchParams);
  const periodo = leitura.periodo;
  const funis = await sql<{ id: string }>(`SELECT id FROM funis ORDER BY ordem, nome`);
  const [{ vendas }, produtos, kpis, recorte] = await Promise.all([
    listarVendas({ de: periodo.de, ate: periodo.ate }),
    produtosDasVendas(),
    kpisAdminDoPeriodo(periodo),
    recorteVendasAdmin(periodo),
  ]);

  const eventos = await eventosDasVendas(vendas.map((v) => v.pedido));
  const porPedido = new Map<string, EventoCapi[]>();
  for (const e of eventos) {
    const lista = porPedido.get(String(e.pedido)) || [];
    lista.push(e);
    porPedido.set(String(e.pedido), lista);
  }

  return (
    <>
      <PageHeader
        titulo="Vendas"
        descricao="Pedidos do período"
      />

      <SeletorPeriodo
        key={`${periodo.de}-${periodo.ate}-${leitura.erro || ""}`}
        periodo={periodo}
        erro={mensagemErroPeriodo(leitura.erro)}
      />

      <FaixaTotais
        itens={[
          { rotulo: "Receita aprovada", valor: dinheiro(kpis.receita) },
          { rotulo: "Vendas aprovadas", valor: String(kpis.vendas) },
          { rotulo: "Ticket médio", valor: dinheiro(kpis.ticket) },
          { rotulo: "Comissão atribuída", valor: dinheiro(kpis.comissao) },
        ]}
      />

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
        <Card>
          <CardContent>
            <ListaRecorte
              titulo="Afiliado e direto"
              fatias={[recorte.origemCanal.afiliado, recorte.origemCanal.direto]}
            />
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <ListaRecorte titulo="Por campanha" fatias={recorte.campanhas} />
          </CardContent>
        </Card>
      </div>

      <TabelaVendas
        key={`${periodo.de}-${periodo.ate}`}
        vendas={vendas}
        porPedido={porPedido}
        funisCadastrados={funis.map((f) => f.id)}
        produtos={produtos}
        de={periodo.de}
        ate={periodo.ate}
      />
    </>
  );
}
