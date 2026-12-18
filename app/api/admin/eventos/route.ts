import { NextResponse } from "next/server";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const u = new URL(req.url);
  const funil = String(u.searchParams.get("funil") || "").trim().toLowerCase();
  const event = String(u.searchParams.get("event") || "").trim();
  const pedido = String(u.searchParams.get("pedido") || "").trim();
  try {
    await garantirSchema();
    const where: string[] = [];
    const params: unknown[] = [];
    if (funil) {
      params.push(funil);
      where.push(`funnel = $${params.length}`);
    }
    if (event) {
      params.push(event);
      where.push(`event_name = $${params.length}`);
    }
    // Filtro por venda: o log deixou de ser solto e passa a responder
    // "o que saiu por este pedido" na tela de vendas.
    if (pedido) {
      params.push(pedido);
      where.push(`pedido = $${params.length}`);
    }
    const clausula = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const rows = await sql(
      `SELECT id, event_name, event_id, content_name, funnel, funnel_language, audiencia,
              pixel_id, fb_success, fb_events_received, valor, moeda, email, erro, pedido, criado_em
         FROM capi_event_logs ${clausula} ORDER BY criado_em DESC LIMIT 200`,
      params,
    );
    return NextResponse.json({ ok: true, eventos: rows });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
