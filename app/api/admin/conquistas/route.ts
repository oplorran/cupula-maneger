import { NextResponse } from "next/server";
import { sessaoAdmin } from "@/lib/auth";
import {
  desativarConquista,
  gravarDesafio,
  gravarMarco,
  listarDesafiosCatalogo,
  listarMarcosCatalogo,
} from "@/lib/conquistas";
import { garantirSchema } from "@/lib/schema";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  try {
    await garantirSchema();
    const [marcos, desafios, funis] = await Promise.all([
      listarMarcosCatalogo(),
      listarDesafiosCatalogo(),
      sql<{ id: string; nome: string }>(`SELECT id, nome FROM funis ORDER BY ordem, nome`),
    ]);
    return NextResponse.json({ ok: true, marcos, desafios, funis });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  try {
    await garantirSchema();
    const form = await req.formData();
    const acao = String(form.get("acao") || "salvar");
    const tipo = String(form.get("tipo") || "");
    const id = Number(form.get("id") || 0) || undefined;

    if (acao === "desativar") {
      if ((tipo !== "marco" && tipo !== "desafio") || !id) {
        return NextResponse.json({ ok: false, motivo: "dados" }, { status: 400 });
      }
      await desativarConquista(tipo, id);
      return NextResponse.json({ ok: true });
    }

    const emblema = form.get("emblema");
    const arquivo = emblema instanceof File ? emblema : null;
    const nome = String(form.get("nome") || "");
    const valor = Number(form.get("valor") || 0);
    const ativo = String(form.get("ativo") || "1") !== "0";

    if (tipo === "marco") {
      const r = await gravarMarco({ id, nome, valor, ativo, emblema: arquivo });
      if (!r.ok) return NextResponse.json(r, { status: 400 });
      return NextResponse.json(r);
    }
    if (tipo === "desafio") {
      const r = await gravarDesafio({
        id,
        nome,
        valor,
        funil: String(form.get("funil") || ""),
        periodo: String(form.get("periodo") || ""),
        ativo,
        emblema: arquivo,
      });
      if (!r.ok) return NextResponse.json(r, { status: 400 });
      return NextResponse.json(r);
    }
    return NextResponse.json({ ok: false, motivo: "dados" }, { status: 400 });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
