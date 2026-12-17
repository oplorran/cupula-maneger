import { NextResponse } from "next/server";
import { abrirSessao, opcoesCookie, nomeCookie } from "@/lib/auth";
import { sql } from "@/lib/db";
import { conferirSenha } from "@/lib/senha";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: string; senha?: string };
  const email = String(body.email || "").trim().toLowerCase();
  const senha = String(body.senha || "");
  if (!email || !senha) return NextResponse.json({ error: "dados" }, { status: 400 });
  try {
    await garantirSchema();
    const rows = await sql<{ id: number; senha_hash: string; ativo: boolean }>(
      `SELECT id, senha_hash, ativo FROM usuarios WHERE email = $1 AND papel = 'afiliado' LIMIT 1`,
      [email],
    );
    if (!rows[0] || !rows[0].ativo || !conferirSenha(senha, rows[0].senha_hash)) {
      return NextResponse.json({ error: "credenciais" }, { status: 401 });
    }
    const id = await abrirSessao(rows[0].id, "afiliado");
    const res = NextResponse.json({ ok: true });
    res.cookies.set(opcoesCookie("afiliado", id));
    return res;
  } catch {
    return NextResponse.json({ error: "banco" }, { status: 503 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(nomeCookie("afiliado"), "", { maxAge: 0, path: "/" });
  return res;
}
