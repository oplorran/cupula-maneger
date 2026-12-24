import { NextResponse } from "next/server";
import { sessaoAdmin } from "@/lib/auth";
import { idValido } from "@/lib/id";
import { garantirSchema } from "@/lib/schema";
import {
  criarAdmin,
  definirAtivoAdmin,
  editarAdmin,
  listarAdmins,
  type MotivoUsuario,
} from "@/lib/usuarios-admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function statusDe(motivo: MotivoUsuario): number {
  if (motivo === "duplicado" || motivo === "email_afiliado" || motivo === "ultimo_admin" || motivo === "propria_conta") {
    return 409;
  }
  if (motivo === "banco") return 500;
  return 400;
}

export async function GET() {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  try {
    await garantirSchema();
    const admins = await listarAdmins();
    return NextResponse.json({ ok: true, admins });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const sessao = await sessaoAdmin();
  if (!sessao) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    await garantirSchema();

    if (typeof b.ativo === "boolean" && b.id != null && b.email == null && b.nome == null) {
      const id = idValido(b.id);
      if (!id) return NextResponse.json({ ok: false, motivo: "id" }, { status: 400 });
      const r = await definirAtivoAdmin({ id, ativo: b.ativo, operadorId: sessao.usuarioId });
      if (!r.ok) return NextResponse.json({ ok: false, motivo: r.motivo }, { status: statusDe(r.motivo) });
      return NextResponse.json({ ok: true });
    }

    if (b.id != null) {
      const id = idValido(b.id);
      if (!id) return NextResponse.json({ ok: false, motivo: "id" }, { status: 400 });
      const r = await editarAdmin({
        id,
        nome: b.nome,
        email: b.email,
        senha: b.senha,
      });
      if (!r.ok) return NextResponse.json({ ok: false, motivo: r.motivo }, { status: statusDe(r.motivo) });
      return NextResponse.json({ ok: true, sessaoEncerrada: r.sessaoEncerrada });
    }

    const r = await criarAdmin({ nome: b.nome, email: b.email, senha: b.senha });
    if (!r.ok) return NextResponse.json({ ok: false, motivo: r.motivo }, { status: statusDe(r.motivo) });
    return NextResponse.json({ ok: true, id: r.id });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
