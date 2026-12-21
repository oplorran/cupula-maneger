import { NextResponse } from "next/server";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const u = new URL(req.url);
  const status = String(u.searchParams.get("status") || "").trim();
  const funil = String(u.searchParams.get("funil") || "").trim();
  const q = String(u.searchParams.get("q") || "").trim().slice(0, 120);
  try {
    await garantirSchema();
    const where: string[] = [];
    const params: unknown[] = [];
    if (status) {
      params.push(status);
      where.push(`status = $${params.length}`);
    }
    if (funil) {
      params.push(funil);
      where.push(`funil = $${params.length}`);
    }
    if (q) {
      params.push(`%${q}%`);
      where.push(`(pedido ILIKE $${params.length} OR email ILIKE $${params.length} OR nome ILIKE $${params.length} OR produto ILIKE $${params.length} OR codigo ILIKE $${params.length} OR funil ILIKE $${params.length})`);
    }
    const clausula = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const filtrado = Boolean(q || status || funil);
    const rows = await sql<{ pedido: string }>(
      `SELECT id, pedido, codigo, email, nome, produto, valor, comissao, moeda, status, evento, funil, idioma, url, criado_em
         FROM vendas ${clausula} ORDER BY criado_em DESC LIMIT ${filtrado ? 500 : 200}`,
      params,
    );
    const pedidos = rows.map((v) => v.pedido);
    const eventos = pedidos.length
      ? await sql(
          `SELECT pedido, event_name, pixel_id, fb_success, erro, criado_em
             FROM capi_event_logs
            WHERE pedido = ANY($1)
            ORDER BY criado_em`,
          [pedidos],
        )
      : [];
    return NextResponse.json({ ok: true, vendas: rows, eventos });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
