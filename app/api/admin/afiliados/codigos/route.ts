import { NextResponse } from "next/server";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { idValido } from "@/lib/id";
import {
  apagarCodigo,
  buracos,
  ehUpsell,
  listarCodigos,
  salvarCodigo,
} from "@/lib/afiliado-codigos";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

/**
 * Códigos de afiliado por produto.
 *
 * A tela do afiliado existe porque um código só no cadastro não basta: a
 * PerfectPay emite um código por produto e o upsell servido com o código do
 * front vira tráfego do produtor, calado. Aqui o código é por (funil, idioma,
 * slot) e o que falta aparece em `buracos`.
 *
 * ATENÇÃO: hoje nenhuma tela consome esta rota — o painel grava pelo
 * `afiliados/atribuicao`. Ela fica como API para quem chama de fora; se um dia
 * for removida, tirar as quatro funções de `afiliado-codigos` junto.
 */

async function afiliadoDoId(id: number) {
  const rows = await sql<{ id: number; nome: string | null; email: string; codigo: string; codigo_perfectpay: string | null }>(
    `SELECT id, nome, email, codigo, codigo_perfectpay FROM afiliados WHERE id = $1 LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

async function montar(afiliadoId: number) {
  const [codigos, faltando] = await Promise.all([listarCodigos(afiliadoId), buracos(afiliadoId)]);
  return {
    codigos: codigos.map((c) => ({ ...c, id: Number(c.id), upsell: ehUpsell(c.slot) })),
    buracos: faltando.map((b) => ({ ...b, upsell: ehUpsell(b.slot) })),
  };
}

export async function GET(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const id = idValido(new URL(req.url).searchParams.get("afiliadoId"));
  if (id === null) return NextResponse.json({ ok: false, motivo: "dados" }, { status: 400 });
  try {
    await garantirSchema();
    const af = await afiliadoDoId(id);
    if (!af) return NextResponse.json({ ok: false, motivo: "afiliado" }, { status: 404 });
    return NextResponse.json({ ok: true, afiliado: af, ...(await montar(id)) });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const afiliadoId = idValido(b.afiliadoId);
  try {
    await garantirSchema();
    if (afiliadoId === null) {
      return NextResponse.json({ ok: false, motivo: "dados" }, { status: 400 });
    }
    if (b.remover) {
      const ok = await apagarCodigo(afiliadoId, Number(b.id || 0));
      if (!ok) return NextResponse.json({ ok: false, motivo: "vazio" }, { status: 404 });
      return NextResponse.json({ ok: true, ...(await montar(afiliadoId)) });
    }
    const r = await salvarCodigo({
      afiliadoId,
      funil: String(b.funil || ""),
      idioma: String(b.idioma || "en"),
      slot: String(b.slot || "front"),
      codigo: String(b.codigo || ""),
    });
    if (!r.ok) {
      const status = r.motivo === "em_uso" ? 409 : 400;
      return NextResponse.json({ ok: false, motivo: r.motivo }, { status });
    }
    return NextResponse.json({ ok: true, id: r.id, ...(await montar(afiliadoId)) });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
