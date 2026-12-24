import { NextResponse } from "next/server";
import { salvarAfiliado, removerAfiliado } from "@/lib/afiliado-identidade";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { idValido } from "@/lib/id";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  try {
    await garantirSchema();
    const afiliados = await sql(
      `SELECT a.id, a.nome, a.email, a.ativo, a.criado_em,
              (SELECT count(*) FROM afiliado_dominios d WHERE d.afiliado_id = a.id)::int AS dominios,
              (SELECT count(*) FROM afiliado_codigos c WHERE c.afiliado_id = a.id AND c.slot <> '')::int AS codigos,
              (SELECT count(*) FROM afiliado_funis f WHERE f.afiliado_id = a.id AND f.liberado = true)::int AS funis
         FROM afiliados a ORDER BY a.criado_em DESC`,
    );
    return NextResponse.json({ ok: true, afiliados });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}

/**
 * Cadastro de afiliado.
 *
 * Não pede código: a PerfectPay emite um código por produto e o afiliado novo
 * ainda não está em produto nenhum, então código no cadastro só fazia pedir
 * informação antes de existir contexto. Nome, e-mail e senha bastam.
 */
export async function POST(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    await garantirSchema();
    if (b.remover) {
      const alvo = idValido(b.id);
      if (!alvo) return NextResponse.json({ ok: false, motivo: "id" }, { status: 400 });
      await removerAfiliado(alvo);
      return NextResponse.json({ ok: true });
    }

    // Ativar/desativar não mexe no cadastro: é o interruptor do acesso.
    if (typeof b.ativo === "boolean" && b.id && !b.email) {
      const alvo = idValido(b.id);
      if (!alvo) return NextResponse.json({ ok: false, motivo: "id" }, { status: 400 });
      await sql(`UPDATE afiliados SET ativo = $2 WHERE id = $1`, [alvo, b.ativo]);
      await sql(
        `UPDATE usuarios SET ativo = $2
          WHERE id = (SELECT usuario_id FROM afiliados WHERE id = $1)
            AND papel = 'afiliado'`,
        [alvo, b.ativo],
      );
      return NextResponse.json({ ok: true });
    }

    const r = await salvarAfiliado({
      nome: String(b.nome || ""),
      email: String(b.email || ""),
      senha: String(b.senha || ""),
      id: b.id ? Number(b.id) : undefined,
    });
    if (!r.ok) {
      return NextResponse.json({ ok: false, motivo: r.motivo }, { status: 400 });
    }
    return NextResponse.json({ ok: true, id: r.id });
  } catch (erro) {
    const msg = erro instanceof Error ? erro.message : "";
    if (msg === "id") return NextResponse.json({ ok: false, motivo: "id" }, { status: 400 });
    if (/duplicate|unique/i.test(msg)) return NextResponse.json({ ok: false, motivo: "duplicado" }, { status: 409 });
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
