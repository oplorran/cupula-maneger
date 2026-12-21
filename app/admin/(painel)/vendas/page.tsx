import { EmptyState, PageHeader } from "@/components/ui";
import { TabelaVendas, type EventoCapi } from "@/components/TabelaVendas";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminVendasPage() {
  if (!(await sessaoAdmin())) return null;
  await garantirSchema();
  const funis = await sql<{ id: string }>(`SELECT id FROM funis ORDER BY ordem, nome`);
  const vendas = await sql<{
    pedido: string; codigo: string | null; email: string | null; nome: string | null; produto: string | null;
    valor: string; comissao: string; moeda: string; status: string; evento: string | null; funil: string | null;
    idioma: string | null; criado_em: string;
  }>(
    `SELECT pedido, codigo, email, nome, produto, valor, comissao, moeda, status, evento, funil, idioma, criado_em
       FROM vendas ORDER BY criado_em DESC LIMIT 200`,
  );

  // Eventos CAPI das vendas listadas. Uma consulta só, agrupada em memória:
  // N+1 numa tela de 200 linhas pesaria.
  const pedidos = vendas.map((v) => v.pedido);
  const eventos = pedidos.length
    ? await sql<EventoCapi>(
        `SELECT pedido, event_name, pixel_id, fb_success, erro, criado_em
           FROM capi_event_logs
          WHERE pedido = ANY($1)
          ORDER BY criado_em`,
        [pedidos],
      )
    : [];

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
        descricao="Compras recebidas pelo webhook da Perfect Pay"
        meta={
          <>
            <span>{vendas.length} registro(s) no recorte</span>
            <span>· a busca consulta o histórico, não só este recorte</span>
          </>
        }
      />

      {vendas.length === 0 ? (
        <EmptyState
          variante="pagina"
          titulo="Sem vendas registradas"
          descricao="As compras aparecem aqui assim que o webhook da Perfect Pay entregar o primeiro pedido aprovado."
        />
      ) : (
        <TabelaVendas vendas={vendas} porPedido={porPedido} funisCadastrados={funis.map((f) => f.id)} />
      )}
    </>
  );
}
