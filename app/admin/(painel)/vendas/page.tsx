import { Breadcrumb, EmptyState, Mono, PageHeader, StatusBadge, Table, TableWrap, TBody, Td, TdVazio, Th, THead, Tr  } from "@/components/ui";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** status do gateway → estado visual do selo */
function tomDoStatus(status: string) {
  if (status === "approved") return "ok" as const;
  if (status === "refunded" || status === "chargeback") return "erro" as const;
  if (status === "pending" || status === "waiting_payment") return "aviso" as const;
  return "neutro" as const;
}

export default async function AdminVendasPage() {
  if (!(await sessaoAdmin())) return null;
  await garantirSchema();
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
    ? await sql<{ pedido: string; event_name: string; pixel_id: string | null; fb_success: boolean; erro: string | null; criado_em: string }>(
        `SELECT pedido, event_name, pixel_id, fb_success, erro, criado_em
           FROM capi_event_logs
          WHERE pedido = ANY($1)
          ORDER BY criado_em`,
        [pedidos],
      )
    : [];
  const porPedido = new Map<string, typeof eventos>();
  for (const e of eventos) {
    const lista = porPedido.get(String(e.pedido)) || [];
    lista.push(e);
    porPedido.set(String(e.pedido), lista);
  }

  return (
    <>
      <Breadcrumb itens={[{ rotulo: "Início" }, { rotulo: "Vendas" }]} className="mb-3" />
      <PageHeader titulo="Vendas" descricao="Compras recebidas pelo webhook da Perfect Pay" />

      <TableWrap className="largo">
        <Table>
          <THead>
            <Tr>
              <Th>Pedido</Th>
              <Th>Status</Th>
              <Th>Email</Th>
              <Th>Produto</Th>
              <Th>Valor</Th>
              <Th>Comissão</Th>
              <Th>Afiliado</Th>
              <Th>Funil</Th>
              <Th>Idioma</Th>
              <Th>Quando</Th>
            </Tr>
          </THead>
          <TBody>
            {vendas.length === 0 ? (
              <TdVazio colunas={10}>
                Nenhuma venda ainda. As compras aparecem aqui quando o webhook da Perfect Pay entregar o primeiro pedido.
              </TdVazio>
            ) : (
              vendas.map((v) => {
                const evs = porPedido.get(v.pedido) || [];
                return (
                  <Tr key={v.pedido}>
                    <Td>
                      {evs.length ? (
                        <details>
                          <summary>
                            <Mono>{v.pedido}</Mono>
                          </summary>
                          <p className="mt-1 mb-0 text-xs text-muted-foreground">Eventos CAPI desta venda</p>
                          <ul className="m-0 mt-1 list-none p-0">
                            {evs.map((e, i) => (
                              <li key={i} className="py-0.5">
                                <StatusBadge estado={e.fb_success ? "ok" : "erro"}>{e.event_name}</StatusBadge>{" "}
                                <Mono>{e.pixel_id || "-"}</Mono>{" "}
                                <Mono>{new Date(e.criado_em).toLocaleString("pt-BR")}</Mono>
                                {e.erro ? (
                                  <p className="mt-0.5 mb-0 font-mono text-xs text-muted-foreground">
                                    {e.erro.slice(0, 120)}
                                  </p>
                                ) : null}
                              </li>
                            ))}
                          </ul>
                        </details>
                      ) : (
                        <Mono>{v.pedido}</Mono>
                      )}
                    </Td>
                    <Td>
                      <StatusBadge estado={tomDoStatus(v.status)}>{v.status}</StatusBadge>
                    </Td>
                    <Td>{v.email || "-"}</Td>
                    <Td>{v.produto || "-"}</Td>
                    <Td className="tabular-nums">R$ {Number(v.valor || 0).toFixed(2)}</Td>
                    <Td className="tabular-nums">R$ {Number(v.comissao || 0).toFixed(2)}</Td>
                    <Td>
                      <Mono>{v.codigo || "-"}</Mono>
                    </Td>
                    <Td>{v.funil || "-"}</Td>
                    <Td>{v.idioma || "-"}</Td>
                    <Td className="whitespace-nowrap">{new Date(v.criado_em).toLocaleString("pt-BR")}</Td>
                  </Tr>
                );
              })
            )}
          </TBody>
        </Table>
      </TableWrap>

      {vendas.length === 0 ? (
        <EmptyState
          titulo="Sem vendas registradas"
          descricao="As compras aparecem aqui assim que o webhook da Perfect Pay entregar o primeiro pedido aprovado."
        />
      ) : null}
    </>
  );
}
