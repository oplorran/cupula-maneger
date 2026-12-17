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
                <tr><td colSpan={10} style={{ color: "var(--mudo)" }}>Nenhuma venda ainda.</td></tr>
              ) : vendas.map((v) => (
                <tr key={v.pedido}>
                  <td className="mono">{v.pedido}</td>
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
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
