import { NextResponse } from "next/server";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";
import { hashSenha } from "@/lib/senha";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  try {
    await garantirSchema();
    const afiliados = await sql(
      `SELECT a.id, a.nome, a.email, a.codigo, a.codigo_perfectpay, a.ativo, a.criado_em,
              (SELECT count(*) FROM afiliado_dominios d WHERE d.afiliado_id = a.id)::int AS dominios
         FROM afiliados a ORDER BY a.criado_em DESC`,
    );
    return NextResponse.json({ ok: true, afiliados });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    await garantirSchema();
    if (b.remover) {
      await sql(`DELETE FROM afiliados WHERE id = $1`, [Number(b.id)]);
      await sql(`DELETE FROM usuarios WHERE papel = 'afiliado' AND codigo = $1`, [String(b.codigo || "")]);
      return NextResponse.json({ ok: true });
    }
    const nome = String(b.nome || "").trim();
    const email = String(b.email || "").trim().toLowerCase();
    const codigo = String(b.codigo || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    const senha = String(b.senha || "");
    if (!email || !codigo) return NextResponse.json({ ok: false, motivo: "dados" }, { status: 400 });
    const af = await sql<{ id: number }>(
      `INSERT INTO afiliados (nome, email, codigo, codigo_perfectpay, ativo)
       VALUES ($1,$2,$3,$4,true)
       ON CONFLICT (codigo) DO UPDATE SET nome = EXCLUDED.nome, email = EXCLUDED.email,
         codigo_perfectpay = EXCLUDED.codigo_perfectpay, ativo = true
       RETURNING id`,
      [nome || null, email, codigo, String(b.codigo_perfectpay || "").trim() || null],
    );
    if (senha) {
      const existe = await sql<{ id: number }>(`SELECT id FROM usuarios WHERE email = $1 AND papel = 'afiliado'`, [email]);
      const hash = hashSenha(senha);
      if (existe[0]) {
        await sql(`UPDATE usuarios SET senha_hash = $2, codigo = $3, nome = $4, ativo = true WHERE id = $1`, [
          existe[0].id, hash, codigo, nome || null,
        ]);
      } else {
        await sql(
          `INSERT INTO usuarios (email, senha_hash, papel, codigo, nome) VALUES ($1,$2,'afiliado',$3,$4)`,
          [email, hash, codigo, nome || null],
        );
      }
    }
    return NextResponse.json({ ok: true, id: af[0]?.id });
  } catch (erro) {
    const msg = erro instanceof Error ? erro.message : "";
    if (/duplicate|unique/i.test(msg)) return NextResponse.json({ ok: false, motivo: "duplicado" }, { status: 409 });
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
