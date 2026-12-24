import { EmptyState, PageHeader } from "@/components/ui";
import { TabelaEventos, type EventoCapi2 } from "@/components/TabelaEventos";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminEventosPage() {
  if (!(await sessaoAdmin())) return null;
  await garantirSchema();
  const eventos = await sql<EventoCapi2>(
    `SELECT event_name, event_id, content_name, funnel, funnel_language, audiencia, pixel_id, fb_success,
            fb_events_received, valor, moeda, email, erro, pedido, host, event_source_url, criado_em
       FROM capi_event_logs ORDER BY criado_em DESC LIMIT 200`,
  );
  const jornada = await sql<{ event: string; page_url: string | null; funil: string | null; visitor_id: string | null; criado_em: string }>(
    `SELECT event, page_url, funil, visitor_id, criado_em
       FROM funnel_events ORDER BY criado_em DESC LIMIT 100`,
  );
  const falhas = eventos.filter((e) => !e.fb_success).length;

  return (
    <>
      <PageHeader
        titulo="Eventos CAPI"
        descricao="Disparos para a Conversions API da Meta"
        meta={
          <>
            <span>{eventos.length} evento(s) no recorte</span>
            {falhas > 0 ? <span className="text-destructive">· {falhas} falha(s)</span> : null}
          </>
        }
      />

      {eventos.length === 0 ? (
        <EmptyState
          variante="pagina"
          titulo="Nenhum evento enviado"
          descricao="Os disparos para a Meta aparecem aqui assim que houver tráfego nos funis."
        />
      ) : (
        <TabelaEventos eventos={eventos} />
      )}

      {jornada.length > 0 ? (
        <section className="mt-8">
          <h2 className="mb-3 text-base font-semibold">Jornada do visitante</h2>
          <p className="mb-4 text-sm text-muted-foreground">Acessos e passos enviados pelo funil, com a URL completa.</p>
          <div className="overflow-x-auto rounded-xl bg-card ring-1 ring-foreground/10">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="px-4 py-2 font-semibold">Evento</th>
                  <th className="px-4 py-2 font-semibold">Funil</th>
                  <th className="px-4 py-2 font-semibold">URL</th>
                  <th className="px-4 py-2 font-semibold">Quando</th>
                </tr>
              </thead>
              <tbody>
                {jornada.map((e, i) => (
                  <tr key={i} className="border-b border-border/50">
                    <td className="px-4 py-2">{e.event}</td>
                    <td className="px-4 py-2">{e.funil || "-"}</td>
                    <td className="max-w-[28rem] truncate px-4 py-2 font-mono text-xs">{e.page_url || "-"}</td>
                    <td className="px-4 py-2 text-muted-foreground">{String(e.criado_em).replace("T", " ").slice(0, 19)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </>
  );
}
