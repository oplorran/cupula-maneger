import { NextResponse } from "next/server";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  try {
    await garantirSchema();
    const funis = await sql(
      `SELECT id, nome, projeto, site_cupula, base_url, ativo, ordem, idiomas, criado_em FROM funis ORDER BY ordem, nome`,
    );
    return NextResponse.json({ ok: true, funis });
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
      const id = String(b.id || "");
      // O manager não apaga o site, mas apagar o funil daqui deixa checkouts e
      // liberações órfãos, e o gateway passa a responder `funil_indisponivel`.
      const refs = await sql<{ checkouts: number; liberacoes: number }>(
        `SELECT (SELECT count(*) FROM checkout_links WHERE funil = $1)::int AS checkouts,
                (SELECT count(*) FROM afiliado_funis WHERE funil = $1)::int AS liberacoes`,
        [id],
      );
      await sql(`DELETE FROM funis WHERE id = $1`, [id]);
      return NextResponse.json({ ok: true, orfaos: refs[0] });
    }
    const id = String(b.id || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
    const nome = String(b.nome || "").trim();
    if (!id || !nome) return NextResponse.json({ ok: false, motivo: "dados" }, { status: 400 });
    const baseUrl = String(b.base_url || "").trim();
    const siteCupula = String(b.site_cupula || "").trim() || null;

    // O manager não cria o site, então o funil sem site não tem onde rodar: o
    // afiliado não teria link de entrada para divulgar.
    if (!baseUrl && !siteCupula) return NextResponse.json({ ok: false, motivo: "sem_site" }, { status: 400 });

    // Um funil por site/projeto da Cúpula: o mesmo slug de site em dois funis
    // faria o domínio do afiliado abrir o funil errado.
    if (siteCupula) {
      const ocupado = await sql<{ id: string }>(
        `SELECT id FROM funis WHERE lower(site_cupula) = lower($1) AND id <> $2 LIMIT 1`,
        [siteCupula, id],
      );
      if (ocupado[0]) return NextResponse.json({ ok: false, motivo: "site_em_uso", funil: ocupado[0].id }, { status: 409 });
    }

    // Idiomas publicados: normalizados e sem repetição. Vazio volta para 'en',
    // que é o mínimo que o funil precisa para o gateway servir.
    const idiomas = Array.from(
      new Set(
        String(b.idiomas || "en")
          .split(",")
          .map((i) => i.trim().toLowerCase().replace(/[^a-z-]/g, ""))
          .filter(Boolean),
      ),
    );
    if (!idiomas.length) idiomas.push("en");

    const rows = await sql(
      `INSERT INTO funis (id, nome, projeto, site_cupula, base_url, ativo, ordem, idiomas)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (id) DO UPDATE SET
         nome = EXCLUDED.nome, projeto = EXCLUDED.projeto, site_cupula = EXCLUDED.site_cupula,
         base_url = EXCLUDED.base_url, ativo = EXCLUDED.ativo, ordem = EXCLUDED.ordem,
         idiomas = EXCLUDED.idiomas, atualizado_em = now()
       RETURNING id, nome, projeto, site_cupula, base_url, ativo, ordem, idiomas`,
      [
        id,
        nome,
        String(b.projeto || "").trim(),
        siteCupula,
        baseUrl,
        b.ativo === undefined ? true : Boolean(b.ativo),
        Number(b.ordem || 0) || 0,
        idiomas.join(","),
      ],
    );
    return NextResponse.json({ ok: true, funil: rows[0] });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
