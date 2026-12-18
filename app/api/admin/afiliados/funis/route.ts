import { NextResponse } from "next/server";
import { sessaoAdmin } from "@/lib/auth";
import { liberacoesDoAfiliado, liberarFunil } from "@/lib/afiliado-funis";
import { idValido } from "@/lib/id";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

/**
 * Funil como produto: quais funis este afiliado pode vender.
 *
 * Só o admin libera. A liberação é o que o gateway checa antes de servir
 * checkout para o afiliado, então é aqui que o produto nasce e morre.
 */

export async function GET(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const afiliadoId = idValido(new URL(req.url).searchParams.get("afiliadoId"));
  try {
    await garantirSchema();
    if (afiliadoId === null) return NextResponse.json({ ok: false, motivo: "afiliado" }, { status: 400 });
    return NextResponse.json({ ok: true, funis: await liberacoesDoAfiliado(afiliadoId) });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const afiliadoId = idValido(b.afiliadoId);
  const funil = String(b.funil || "");
  const liberado = b.liberado !== false;
  try {
    await garantirSchema();
    if (afiliadoId === null) return NextResponse.json({ ok: false, motivo: "dados" }, { status: 400 });
    const ok = await liberarFunil(afiliadoId, funil, liberado);
    if (!ok) return NextResponse.json({ ok: false, motivo: "dados" }, { status: 400 });
    return NextResponse.json({ ok: true, funis: await liberacoesDoAfiliado(afiliadoId) });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
