import { NextResponse } from "next/server";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  try {
    await garantirSchema();
    const funis = await sql(
      `SELECT id, nome, projeto, site_cupula, base_url, ativo, ordem, criado_em FROM funis ORDER BY ordem, nome`,
    );
    return NextResponse.json({ ok: true, funis });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    await garantirSchema();
    if (b.remover) {
      await sql(`DELETE FROM funis WHERE id = $1`, [String(b.id || "")]);
      return NextResponse.json({ ok: true });
    }
    const id = String(b.id || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
    const nome = String(b.nome || "").trim();
    if (!id || !nome) return NextResponse.json({ ok: false, motivo: "dados" }, { status: 400 });
    const rows = await sql(
      `INSERT INTO funis (id, nome, projeto, site_cupula, base_url, ativo, ordem)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (id) DO UPDATE SET
         nome = EXCLUDED.nome, projeto = EXCLUDED.projeto, site_cupula = EXCLUDED.site_cupula,
         base_url = EXCLUDED.base_url, ativo = EXCLUDED.ativo, ordem = EXCLUDED.ordem,
         atualizado_em = now()
       RETURNING id, nome, projeto, site_cupula, base_url, ativo, ordem`,
      [
        id,
        nome,
        String(b.projeto || "").trim(),
        String(b.site_cupula || "").trim() || null,
        String(b.base_url || "").trim(),
        b.ativo === undefined ? true : Boolean(b.ativo),
        Number(b.ordem || 0) || 0,
      ],
    );
    return NextResponse.json({ ok: true, funil: rows[0] });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
