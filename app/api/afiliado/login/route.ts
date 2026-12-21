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
    // Quem entra em `/afiliado` não é "o usuário de papel afiliado", é quem tem
    // um cadastro de afiliado. Sem isso, um afiliado criado com o e-mail do
    // admin (que continua `admin`, e é o desejado) não conseguia entrar aqui.
    const rows = await sql<{ id: number; senha_hash: string; ativo: boolean }>(
      `SELECT u.id, u.senha_hash, u.ativo
         FROM usuarios u
        WHERE u.email = $1
          AND EXISTS (SELECT 1 FROM afiliados a WHERE a.usuario_id = u.id AND a.ativo = true)
        LIMIT 1`,
      [email],
    );
    if (!rows[0] || !rows[0].ativo || senha.length < SENHA_MINIMA || !conferirSenha(senha, rows[0].senha_hash)) {
      registrarFalha(email, ip);
      return NextResponse.json(
        { error: "credenciais", restantes: limite.restantes - 1 },
        { status: 401 },
      );
    }
    limparLimite(email, ip);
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
