import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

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

  // Eventos CAPI das vendas listadas. Uma consulta so, agrupada em memoria:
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
      <div className="titulo-pagina">
        <div>
          <h1>Vendas</h1>
          <div className="sub">Compras recebidas pelo webhook da Perfect Pay</div>
        </div>
      </div>
      <div className="cartao">
        <div className="tabela-wrap">
          <table className="tabela">
            <thead>
              <tr>
                <th>Pedido</th><th>Status</th><th>Email</th><th>Produto</th><th>Valor</th>
                <th>Comissão</th><th>Afiliado</th><th>Funil</th><th>Idioma</th><th>Quando</th>
              </tr>
            </thead>
            <tbody>
              {vendas.length === 0 ? (
                <tr><td colSpan={10} className="vazio">Nenhuma venda ainda.</td></tr>
              ) : vendas.map((v) => {
                const evs = porPedido.get(v.pedido) || [];
                return (
                <tr key={v.pedido}>
                  <td className="mono">
                    {evs.length ? (
                      <details>
                        <summary>{v.pedido}</summary>
                        <div className="dica">Eventos CAPI desta venda</div>
                        <ul className="lista-limpa">
                          {evs.map((e, i) => (
                            <li key={i}>
                              <span className={e.fb_success ? "selo ok" : "selo erro"}>{e.event_name}</span>{" "}
                              <span className="mono">{e.pixel_id || "-"}</span>{" "}
                              <span className="mono">{new Date(e.criado_em).toLocaleString("pt-BR")}</span>
                              {e.erro ? <div className="dica mono">{e.erro.slice(0, 120)}</div> : null}
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : (
                      v.pedido
                    )}
                  </td>
                  <td><span className={v.status === "approved" ? "selo ok" : v.status === "refunded" || v.status === "chargeback" ? "selo erro" : "selo"}>{v.status}</span></td>
                  <td>{v.email || "-"}</td>
                  <td>{v.produto || "-"}</td>
                  <td>R$ {Number(v.valor || 0).toFixed(2)}</td>
                  <td>R$ {Number(v.comissao || 0).toFixed(2)}</td>
                  <td className="mono">{v.codigo || "-"}</td>
                  <td>{v.funil || "-"}</td>
                  <td>{v.idioma || "-"}</td>
                  <td>{new Date(v.criado_em).toLocaleString("pt-BR")}</td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
