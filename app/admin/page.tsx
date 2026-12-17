import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminHome() {
  if (!(await sessaoAdmin())) return null;
  await garantirSchema();
  const [vendas] = await sql<{ total: number; aprovadas: number; receita: string }>(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE status = 'approved')::int AS aprovadas,
            COALESCE(sum(valor) FILTER (WHERE status = 'approved'), 0) AS receita FROM vendas`,
  );
  const [capi] = await sql<{ total: number; falhas: number; ultimas: number }>(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE fb_success = false)::int AS falhas,
            count(*) FILTER (WHERE criado_em > now() - interval '24 hours')::int AS ultimas FROM capi_event_logs`,
  );
  const [dados] = await sql<{ afiliados: number; dominios: number; funis: number; checkouts: number; retentativas: number }>(
    `SELECT (SELECT count(*) FROM afiliados)::int AS afiliados,
            (SELECT count(*) FROM afiliado_dominios)::int AS dominios,
            (SELECT count(*) FROM funis)::int AS funis,
            (SELECT count(*) FROM checkout_links)::int AS checkouts,
            (SELECT count(*) FROM capi_retentativas WHERE resolvido = false)::int AS retentativas`,
  );
  const ultimas = await sql<{ pedido: string; email: string | null; produto: string | null; valor: string; status: string; criado_em: string }>(
    `SELECT pedido, email, produto, valor, status, criado_em FROM vendas ORDER BY criado_em DESC LIMIT 8`,
  );
  const eventos = await sql<{ event_name: string; funnel: string | null; pixel_id: string | null; fb_success: boolean; valor: string | null; criado_em: string }>(
    `SELECT event_name, funnel, pixel_id, fb_success, valor, criado_em FROM capi_event_logs ORDER BY criado_em DESC LIMIT 8`,
  );
  const receitaNum = Number(vendas?.receita || 0);

  return (
    <>
      <div className="titulo-pagina">
        <div>
          <h1>Visão geral</h1>
          <div className="sub">Resumo de vendas, CAPI e cadastros</div>
        </div>
      </div>

      <div className="grade">
        <div className="indicador">
          <div className="rotulo">Vendas aprovadas</div>
          <div className="valor">{vendas?.aprovadas ?? 0}</div>
          <div className="detalhe">de {vendas?.total ?? 0} recebidas</div>
        </div>
        <div className="indicador">
          <div className="rotulo">Receita</div>
          <div className="valor">R$ {receitaNum.toFixed(2)}</div>
          <div className="detalhe">somatório aprovado</div>
        </div>
        <div className="indicador">
          <div className="rotulo">Eventos CAPI (24h)</div>
          <div className="valor">{capi?.ultimas ?? 0}</div>
          <div className="detalhe">{capi?.falhas ?? 0} falhas no total</div>
        </div>
        <div className="indicador">
          <div className="rotulo">Afiliados / Domínios</div>
          <div className="valor">{dados?.afiliados ?? 0} / {dados?.dominios ?? 0}</div>
          <div className="detalhe">{dados?.funis ?? 0} funis · {dados?.checkouts ?? 0} checkouts</div>
        </div>
      </div>

      {dados?.retentativas ? (
        <div className="alerta aviso">
          {dados.retentativas} evento(s) na fila de retentativa da CAPI. Reprocesse em <code>/api/cron/capi-retentativas</code>.
        </div>
      ) : null}

      <div className="cartao">
        <h2>Últimas vendas</h2>
        <div className="tabela-wrap">
          <table className="tabela">
            <thead>
              <tr><th>Pedido</th><th>Email</th><th>Produto</th><th>Valor</th><th>Status</th><th>Quando</th></tr>
            </thead>
            <tbody>
              {ultimas.length === 0 ? (
                <tr><td colSpan={6} style={{ color: "var(--mudo)" }}>Nenhuma venda recebida ainda.</td></tr>
              ) : ultimas.map((v) => (
                <tr key={v.pedido}>
                  <td className="mono">{v.pedido}</td>
                  <td>{v.email || "-"}</td>
                  <td>{v.produto || "-"}</td>
                  <td>R$ {Number(v.valor || 0).toFixed(2)}</td>
                  <td><span className={v.status === "approved" ? "selo ok" : "selo"}>{v.status}</span></td>
                  <td>{new Date(v.criado_em).toLocaleString("pt-BR")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="cartao">
        <h2>Últimos eventos CAPI</h2>
        <div className="tabela-wrap">
          <table className="tabela">
            <thead>
              <tr><th>Evento</th><th>Funil</th><th>Pixel</th><th>Resultado</th><th>Valor</th><th>Quando</th></tr>
            </thead>
            <tbody>
              {eventos.length === 0 ? (
                <tr><td colSpan={6} style={{ color: "var(--mudo)" }}>Nenhum evento enviado ainda.</td></tr>
              ) : eventos.map((e, i) => (
                <tr key={i}>
                  <td>{e.event_name}</td>
                  <td>{e.funnel || "-"}</td>
                  <td className="mono">{e.pixel_id || "-"}</td>
                  <td>{e.fb_success ? <span className="selo ok">ok</span> : <span className="selo erro">falha</span>}</td>
                  <td>{e.valor ? `R$ ${Number(e.valor).toFixed(2)}` : "-"}</td>
                  <td>{new Date(e.criado_em).toLocaleString("pt-BR")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
