import { NextResponse } from "next/server";
import { sessaoAfiliado } from "@/lib/auth";
import { afiliadoPodeFunil } from "@/lib/afiliado-funis";
import { pixelDoCard, pixelsDoAfiliado, salvarPixelDoCard } from "@/lib/pixel-produto";
import { garantirSchema } from "@/lib/schema";
import { sql } from "@/lib/db";
import { funisDoAfiliado } from "@/lib/afiliado-funis";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Pixel/token do afiliado por produto (funil + idioma).
 * GET nunca devolve o token. POST com token em branco mantém o salvo.
 */
export async function GET(req: Request) {
  const s = await sessaoAfiliado();
  if (!s) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  try {
    await garantirSchema();
    const u = new URL(req.url);
    const funil = String(u.searchParams.get("funil") || "").trim().toLowerCase();
    const idioma = String(u.searchParams.get("idioma") || "").trim().toLowerCase();
    if (funil) {
      if (!(await afiliadoPodeFunil(s.afiliadoId, funil))) {
        return NextResponse.json({ ok: false, motivo: "funil_nao_liberado" }, { status: 403 });
      }
      const card = await pixelDoCard(s.afiliadoId, funil, idioma || "en");
      return NextResponse.json({
        ok: true,
        funil,
        idioma: idioma || "en",
        pixelId: card.pixelId,
        tokenSalvo: card.tokenSalvo,
        productCodes: card.productCodes,
        slotsSemCodigo: card.slotsSemCodigo,
      });
    }
    const funis = await funisDoAfiliado(s.afiliadoId);
    const salvos = await pixelsDoAfiliado(s.afiliadoId);
    return NextResponse.json({
      ok: true,
      pixels: salvos.map((p) => ({ productCode: p.productCode, pixelId: p.pixelId, tokenSalvo: p.tokenSalvo })),
      funis: funis.map((f) => f.id),
    });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const s = await sessaoAfiliado();
  if (!s) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    await garantirSchema();
    const funil = String(b.funil || "").trim().toLowerCase();
    const idioma = String(b.idioma || "en").trim().toLowerCase() || "en";
    const idiomas = await sql<{ idiomas: string | null }>(`SELECT idiomas FROM funis WHERE id = $1 LIMIT 1`, [funil]);
    const publicados = String(idiomas[0]?.idiomas || "en")
      .split(",")
      .map((i) => i.trim().toLowerCase())
      .filter(Boolean);
    if (publicados.length && !publicados.includes(idioma)) {
      return NextResponse.json({ ok: false, motivo: "idioma" }, { status: 400 });
    }
    const r = await salvarPixelDoCard({
      afiliadoId: s.afiliadoId,
      funil,
      idioma,
      pixelId: String(b.pixelId || ""),
      pixelToken: String(b.pixelToken || ""),
      productName: String(b.productName || ""),
    });
    if (!r.ok) {
      const status = r.motivo === "funil_nao_liberado" ? 403 : r.motivo === "sem_product_code" ? 409 : 400;
      return NextResponse.json({ ok: false, motivo: r.motivo }, { status });
    }
    const card = await pixelDoCard(s.afiliadoId, funil, idioma);
    return NextResponse.json({
      ok: true,
      pixelId: card.pixelId,
      tokenSalvo: card.tokenSalvo,
      productCodes: card.productCodes,
    });
  } catch (erro) {
    console.error("[afiliado-pixel-produto]", erro instanceof Error ? erro.message : erro);
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
