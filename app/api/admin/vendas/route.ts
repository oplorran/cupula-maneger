import { NextResponse } from "next/server";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const u = new URL(req.url);
  const status = String(u.searchParams.get("status") || "").trim();
  try {
    await garantirSchema();
    const rows = status
      ? await sql(
          `SELECT id, pedido, codigo, email, nome, produto, valor, comissao, moeda, status, evento, funil, idioma, url, criado_em
             FROM vendas WHERE status = $1 ORDER BY criado_em DESC LIMIT 200`,
          [status],
        )
      : await sql(
          `SELECT id, pedido, codigo, email, nome, produto, valor, comissao, moeda, status, evento, funil, idioma, url, criado_em
             FROM vendas ORDER BY criado_em DESC LIMIT 200`,
        );
    return NextResponse.json({ ok: true, vendas: rows });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
