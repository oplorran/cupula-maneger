import { NextResponse } from "next/server";
import { abrirSessao, opcoesCookie, nomeCookie } from "@/lib/auth";
import { sql } from "@/lib/db";
import { conferirLimite, ipDaRequisicao, limparLimite, registrarFalha } from "@/lib/login-limite";
import { conferirSenha } from "@/lib/senha";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

const SENHA_MINIMA = 8;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: string; senha?: string };
  const email = String(body.email || "").trim().toLowerCase().slice(0, 160);
  const senha = String(body.senha || "").slice(0, 200);
  if (!email || !senha) return NextResponse.json({ error: "dados" }, { status: 400 });

  const ip = ipDaRequisicao(req);
  const limite = conferirLimite(email, ip);
  if (limite.bloqueado) {
    return NextResponse.json(
      { error: "bloqueado", esperarSegundos: limite.esperarSegundos },
      { status: 429, headers: { "retry-after": String(limite.esperarSegundos) } },
    );
  }

  try {
    await garantirSchema();
    const rows = await sql<{ id: number; senha_hash: string; ativo: boolean }>(
      `SELECT id, senha_hash, ativo FROM usuarios WHERE email = $1 AND papel = 'admin' LIMIT 1`,
      [email],
    );
    // A regra mínima também vale no servidor: o `minLength` do formulário é
    // contornável, e antes a rota aceitava senha de 1 caractere.
    if (!rows[0] || !rows[0].ativo || senha.length < SENHA_MINIMA || !conferirSenha(senha, rows[0].senha_hash)) {
      registrarFalha(email, ip);
      return NextResponse.json(
        { error: "credenciais", restantes: limite.restantes - 1 },
        { status: 401 },
      );
    }
    limparLimite(email, ip);
    const id = await abrirSessao(rows[0].id, "admin");
    const res = NextResponse.json({ ok: true });
    res.cookies.set(opcoesCookie("admin", id));
    return res;
  } catch {
    return NextResponse.json({ error: "banco" }, { status: 503 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(nomeCookie("admin"), "", { maxAge: 0, path: "/" });
  return res;
}
