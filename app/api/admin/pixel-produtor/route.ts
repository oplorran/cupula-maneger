import { NextResponse } from "next/server";
import { sessaoAdmin } from "@/lib/auth";
import { cifrar, decifrar } from "@/lib/cripto";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  try {
    await garantirSchema();
    const rows = await sql<{ funil: string; idioma: string; pixel_id: string; pixel_token: string; nome: string | null }>(
      `SELECT funil, idioma, pixel_id, pixel_token, nome FROM pixel_produtor ORDER BY funil, idioma`,
    );
    return NextResponse.json({
      ok: true,
      pixels: rows.map((r) => ({
        funil: r.funil,
        idioma: r.idioma,
        pixelId: r.pixel_id,
        temToken: Boolean(decifrar(r.pixel_token || "")),
        nome: r.nome || "",
      })),
    });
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
      await sql(`DELETE FROM pixel_produtor WHERE funil = $1 AND idioma = $2`, [
        String(b.funil || "").trim().toLowerCase(),
        String(b.idioma || "en").trim().toLowerCase(),
      ]);
      return NextResponse.json({ ok: true });
    }
    const funil = String(b.funil || "").trim().toLowerCase();
    const idioma = String(b.idioma || "en").trim().toLowerCase() || "en";
    const pixelId = String(b.pixelId || "").trim();
    const token = String(b.pixelToken || "").trim();
    if (!funil || !pixelId) return NextResponse.json({ ok: false, motivo: "dados" }, { status: 400 });
    if (!/^\d{10,20}$/.test(pixelId)) return NextResponse.json({ ok: false, motivo: "pixel" }, { status: 400 });
    await sql(
      `INSERT INTO pixel_produtor (funil, idioma, pixel_id, pixel_token, nome, atualizado_em)
       VALUES ($1,$2,$3,$4,$5,now())
       ON CONFLICT (funil, idioma) DO UPDATE SET
         pixel_id = EXCLUDED.pixel_id,
         pixel_token = CASE WHEN EXCLUDED.pixel_token = '' THEN pixel_produtor.pixel_token ELSE EXCLUDED.pixel_token END,
         nome = EXCLUDED.nome, atualizado_em = now()`,
      [funil, idioma, pixelId, token ? cifrar(token) : "", String(b.nome || "").trim() || null],
    );
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
