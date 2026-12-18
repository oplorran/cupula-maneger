import { Breadcrumb, Mono, PageHeader, StatusBadge, Table, TableWrap, TBody, Td, TdVazio, Th, THead, Tr  } from "@/components/ui";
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
      <Breadcrumb itens={[{ rotulo: "Início" }, { rotulo: "Eventos CAPI" }]} className="mb-3" />
      <PageHeader titulo="Eventos CAPI" descricao="Eventos enviados à Meta (Conversions API) — CS-003" />

      <TableWrap className="largo">
        <Table>
          <THead>
            <Tr>
              <Th>Evento</Th>
              <Th>Resultado</Th>
              <Th>Funil</Th>
              <Th>Idioma</Th>
              <Th>Pixel</Th>
              <Th>Valor</Th>
              <Th>Email</Th>
              <Th>Erro</Th>
              <Th>Quando</Th>
            </Tr>
          </THead>
          <TBody>
            {eventos.length === 0 ? (
              <TdVazio colunas={9}>
                Nenhum evento registrado ainda. Os envios aparecem aqui depois do primeiro disparo para a Meta.
              </TdVazio>
            ) : (
              eventos.map((e, i) => (
                <Tr key={i}>
                  <Td>
                    {e.event_name}
                    {e.event_id ? (
                      <div className="text-muted-foreground">
                        <Mono>{e.event_id}</Mono>
                      </div>
                    ) : null}
                  </Td>
                  <Td>
                    {e.fb_success ? (
                      <StatusBadge estado="ok">ok · {e.fb_events_received ?? 1}</StatusBadge>
                    ) : (
                      <StatusBadge estado="erro">falha</StatusBadge>
                    )}
                  </Td>
                  <Td>{e.funnel || "-"}</Td>
                  <Td>{e.funnel_language || "-"}</Td>
                  <Td>
                    <Mono>{e.pixel_id || "-"}</Mono>
                  </Td>
                  <Td className="tabular-nums">{e.valor ? `R$ ${Number(e.valor).toFixed(2)}` : "-"}</Td>
                  <Td>{e.email || "-"}</Td>
                  <Td className="max-w-[260px]">
                    <Mono>{e.erro ? e.erro.slice(0, 120) : "-"}</Mono>
                  </Td>
                  <Td className="whitespace-nowrap">{new Date(e.criado_em).toLocaleString("pt-BR")}</Td>
                </Tr>
              ))
            )}
          </TBody>
        </Table>
      </TableWrap>
    </>
  );
}
