import { NextResponse } from "next/server";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  try {
    await garantirSchema();
    const [vendas] = await sql<{ total: number; aprovadas: number; receita: string }>(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE status = 'approved')::int AS aprovadas,
              COALESCE(sum(valor) FILTER (WHERE status = 'approved'), 0) AS receita
         FROM vendas`,
    );
    const [capi] = await sql<{ total: number; falhas: number; ultimos: number }>(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE fb_success = false)::int AS falhas,
              count(*) FILTER (WHERE criado_em > now() - interval '24 hours')::int AS ultimos
         FROM capi_event_logs`,
    );
    const [dados] = await sql<{ afiliados: number; dominios: number; funis: number; checkouts: number; retentativas: number }>(
      `SELECT (SELECT count(*) FROM afiliados)::int AS afiliados,
              (SELECT count(*) FROM afiliado_dominios)::int AS dominios,
              (SELECT count(*) FROM funis)::int AS funis,
              (SELECT count(*) FROM checkout_links)::int AS checkouts,
              (SELECT count(*) FROM capi_retentativas WHERE resolvido = false)::int AS retentativas`,
    );
    const ultimas = await sql(
      `SELECT pedido, email, produto, valor, status, criado_em FROM vendas ORDER BY criado_em DESC LIMIT 10`,
    );
    const eventos = await sql(
      `SELECT event_name, funnel, pixel_id, fb_success, valor, moeda, criado_em
         FROM capi_event_logs ORDER BY criado_em DESC LIMIT 10`,
    );
    return NextResponse.json({ ok: true, vendas, capi, dados, ultimas, eventos });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
