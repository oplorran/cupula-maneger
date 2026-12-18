import { NextResponse } from "next/server";
import { atribuicoesDoAfiliado, salvarAtribuicao } from "@/lib/afiliado-atribuicao";
import { sessaoAdmin } from "@/lib/auth";
import { garantirSchema } from "@/lib/schema";
import { idValido } from "@/lib/id";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const afiliadoId = idValido(new URL(req.url).searchParams.get("afiliadoId"));
  try {
    await garantirSchema();
    if (!afiliadoId) {
      return NextResponse.json({ ok: false, motivo: "dados" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, funis: await atribuicoesDoAfiliado(afiliadoId) });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}

/**
 * Atribui/revoga funil e grava os códigos dos produtos no mesmo pedido.
 *
 * Mesma porta para as duas coisas porque, no fluxo real, elas são o mesmo ato:
 * liberar o funil e dizer quanto ele paga em cada produto.
 */
export async function POST(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const codigos = Array.isArray(b.codigos) ? (b.codigos as Array<Record<string, unknown>>) : [];
  const afiliadoId = idValido(b.afiliadoId);
  if (!afiliadoId) {
    return NextResponse.json({ ok: false, motivo: "dados" }, { status: 400 });
  }
  try {
    await garantirSchema();
    const r = await salvarAtribuicao({
      afiliadoId,
      funil: String(b.funil || ""),
      liberado: b.liberado !== false,
      codigos: codigos.map((c) => ({
        idioma: String(c.idioma || "en"),
        slot: String(c.slot || ""),
        codigo: String(c.codigo || ""),
      })),
    });
    if (!r.ok) {
      const status = r.motivo === "em_uso" ? 409 : 400;
      return NextResponse.json({ ok: false, motivo: r.motivo, detalhe: r.detalhe }, { status });
    }
    const funis = await atribuicoesDoAfiliado(afiliadoId);
    return NextResponse.json({ ok: true, gravados: r.gravados, faltando: r.faltando, funis });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
