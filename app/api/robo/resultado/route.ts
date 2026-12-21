import { NextResponse } from "next/server";
import { sessaoAdmin, sessaoAfiliado } from "@/lib/auth";
import { avaliar, sessaoValida } from "@/lib/robo";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Veredito do Robô de teste.
 *
 * O painel acumula o que o iframe reporta e manda o conjunto aqui no fim. O
 * esperado nunca vem do cliente: é lido da sessão gravada no banco, senão o
 * painel poderia "provar" qualquer coisa.
 */
export async function POST(req: Request) {
  try {
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const sessao = String(b.sessao || "").trim();
    if (!sessao) return NextResponse.json({ ok: false, motivo: "sessao" }, { status: 400 });

    const af = await sessaoAfiliado();
    if (!af && !(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "sessao" }, { status: 401 });

    const esperado = await sessaoValida(sessao, af?.afiliadoId ?? null);
    if (!esperado) return NextResponse.json({ ok: false, motivo: "sessao_expirada" }, { status: 410 });

    const lista = (v: unknown) =>
      (Array.isArray(v) ? v : []).map((x) => String(x ?? "").trim()).filter(Boolean);

    const r = await avaliar(esperado, {
      checkout: String(b.checkout || "").trim(),
      pixels: lista(b.pixels),
      capi: lista(b.capi),
    });
    return NextResponse.json({ encontrado: true, ...r });
  } catch (erro) {
    console.error("[robo/resultado]", erro instanceof Error ? erro.message : erro);
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
