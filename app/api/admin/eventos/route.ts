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
  const q = String(u.searchParams.get("q") || "").trim().slice(0, 120);
  const resultado = String(u.searchParams.get("resultado") || "").trim();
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
    if (resultado === "ok") where.push(`fb_success = true`);
    if (resultado === "falha") where.push(`fb_success = false`);
    if (q) {
      params.push(`%${q}%`);
      where.push(`(event_name ILIKE $${params.length} OR funnel ILIKE $${params.length} OR event_id ILIKE $${params.length} OR email ILIKE $${params.length} OR content_name ILIKE $${params.length} OR pixel_id ILIKE $${params.length} OR pedido ILIKE $${params.length} OR host ILIKE $${params.length} OR event_source_url ILIKE $${params.length})`);
    }
    const clausula = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const filtrado = Boolean(q || funil || event || pedido || resultado);
    const rows = await sql(
      `SELECT id, event_name, event_id, content_name, funnel, funnel_language, audiencia,
              pixel_id, fb_success, fb_events_received, valor, moeda, email, erro, pedido,
              host, event_source_url, criado_em
         FROM capi_event_logs ${clausula} ORDER BY criado_em DESC LIMIT ${filtrado ? 500 : 200}`,
      params,
    );
    return NextResponse.json({ ok: true, eventos: rows });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
