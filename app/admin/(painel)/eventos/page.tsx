import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminEventosPage() {
  if (!(await sessaoAdmin())) return null;
  await garantirSchema();
  const eventos = await sql<{
    event_name: string; event_id: string | null; content_name: string | null; funnel: string | null;
    funnel_language: string | null; audiencia: string | null; pixel_id: string | null; fb_success: boolean;
    fb_events_received: number | null; valor: string | null; moeda: string | null; email: string | null;
    erro: string | null; criado_em: string;
  }>(
    `SELECT event_name, event_id, content_name, funnel, funnel_language, audiencia, pixel_id, fb_success,
            fb_events_received, valor, moeda, email, erro, criado_em
       FROM capi_event_logs ORDER BY criado_em DESC LIMIT 200`,
  );

  return (
    <>
      <div className="titulo-pagina">
        <div>
          <h1>Eventos CAPI</h1>
          <div className="sub">Eventos enviados à Meta (Conversions API) — CS-003</div>
        </div>
      </div>
      <div className="cartao">
        <div className="tabela-wrap">
          <table className="tabela">
            <thead>
              <tr>
                <th>Evento</th><th>Resultado</th><th>Funil</th><th>Idioma</th><th>Pixel</th>
                <th>Valor</th><th>Email</th><th>Erro</th><th>Quando</th>
              </tr>
            </thead>
            <tbody>
              {eventos.length === 0 ? (
                <tr><td colSpan={9} style={{ color: "var(--mudo)" }}>Nenhum evento registrado ainda.</td></tr>
              ) : eventos.map((e, i) => (
                <tr key={i}>
                  <td>
                    {e.event_name}
                    {e.event_id ? <div className="mono" style={{ color: "var(--mudo)" }}>{e.event_id}</div> : null}
                  </td>
                  <td>{e.fb_success ? <span className="selo ok">ok · {e.fb_events_received ?? 1}</span> : <span className="selo erro">falha</span>}</td>
                  <td>{e.funnel || "-"}</td>
                  <td>{e.funnel_language || "-"}</td>
                  <td className="mono">{e.pixel_id || "-"}</td>
                  <td>{e.valor ? `R$ ${Number(e.valor).toFixed(2)}` : "-"}</td>
                  <td>{e.email || "-"}</td>
                  <td className="mono" style={{ maxWidth: 260 }}>{e.erro ? e.erro.slice(0, 120) : "-"}</td>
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
