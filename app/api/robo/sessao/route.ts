import { NextResponse } from "next/server";
import { sessaoAdmin, sessaoAfiliado } from "@/lib/auth";
import { afiliadoPodeFunil } from "@/lib/afiliado-funis";
import { abrirSessaoRobo, fecharSessaoRobo, sessaoValida, urlPermitidaDoRobo } from "@/lib/robo";
import { sql } from "@/lib/db";
import { pixelEsperadoDoAfiliado } from "@/lib/pixel-produto";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Abre a sessão do Robô de teste.
 *
 * Só o dono abre: afiliado com a própria sessão, ou admin. A base do iframe vem
 * do funil cadastrado (e não do corpo) para o robô carregar o domínio do funil
 * de verdade, e o pixel vem do domínio do afiliado quando ele tem um.
 */
export async function POST(req: Request) {
  try {
    await garantirSchema();

    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const funil = String(b.funil || "").trim().toLowerCase();
    const idioma = String(b.idioma || "en").trim().toLowerCase() || "en";
    const alvo = String(b.alvo || "").trim();
    const urlPedida = String(b.url || "").trim();

    const af = await sessaoAfiliado();
    const admin = af ? null : await sessaoAdmin();
    if (!af && !admin) return NextResponse.json({ ok: false, motivo: "sessao" }, { status: 401 });

    const f = await sql<{ base_url: string; ativo: boolean }>(
      `SELECT base_url, ativo FROM funis WHERE id = $1 LIMIT 1`,
      [funil],
    );
    if (!f[0] || !f[0].ativo) return NextResponse.json({ ok: false, motivo: "funil" }, { status: 404 });
    if (!f[0].base_url) return NextResponse.json({ ok: false, motivo: "funil_sem_base_url" }, { status: 409 });
    if (af && !(await afiliadoPodeFunil(af.afiliadoId, funil))) {
      return NextResponse.json({ ok: false, motivo: "funil_nao_liberado" }, { status: 403 });
    }

    if (urlPedida) {
      const dominios = af
        ? await sql<{ host: string }>(
            `SELECT host FROM afiliado_dominios WHERE funil = $1 AND afiliado_id = $2 AND status = 'ativo'`,
            [funil, af.afiliadoId],
          )
        : await sql<{ host: string }>(
            `SELECT host FROM afiliado_dominios WHERE funil = $1 AND status = 'ativo'`,
            [funil],
          );
      if (!urlPermitidaDoRobo(urlPedida, f[0].base_url, dominios.map((d) => d.host))) {
        return NextResponse.json({ ok: false, motivo: "url_invalida" }, { status: 400 });
      }
    }

    // Pixel: produto do afiliado, senão domínio ativo, senão produtor.
    let pixelId = "";
    if (af) {
      pixelId = await pixelEsperadoDoAfiliado(af.afiliadoId, funil, idioma);
    }
    if (af && !pixelId) {
      const d = await sql<{ pixel_id: string | null }>(
        `SELECT pixel_id FROM afiliado_dominios
          WHERE afiliado_id = $1 AND funil = $2 AND status = 'ativo' AND pixel_id IS NOT NULL
          ORDER BY id LIMIT 1`,
        [af.afiliadoId, funil],
      );
      pixelId = String(d[0]?.pixel_id || "");
    }
    if (!pixelId) {
      // pixel_produtor tem PK composta (funil, idioma), não tem `id`.
      const p = await sql<{ pixel_id: string }>(
        `SELECT pixel_id FROM pixel_produtor WHERE funil = $1 AND idioma = $2 LIMIT 1`,
        [funil, idioma],
      );
      pixelId = String(p[0]?.pixel_id || "");
    }

    const r = await abrirSessaoRobo({
      afiliadoId: af ? af.afiliadoId : null,
      funil,
      idioma,
      pixelId,
      baseUrl: f[0].base_url,
      alvo,
      ref: af ? af.codigoDivulgacao : undefined,
      urlPedida: urlPedida || undefined,
    });
    return NextResponse.json({ ok: true, ...r });
  } catch (erro) {
    console.error("[robo/sessao]", erro instanceof Error ? erro.message : erro);
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}

/** Encerra a sessão adiantado (o painel chama ao fechar o robô). */
export async function DELETE(req: Request) {
  const af = await sessaoAfiliado();
  const admin = af ? null : await sessaoAdmin();
  if (!af && !admin) return NextResponse.json({ ok: false, motivo: "sessao" }, { status: 401 });
  const sessao = new URL(req.url).searchParams.get("sessao") || "";
  const atual = await sessaoValida(sessao, af?.afiliadoId ?? null);
  if (!atual) return NextResponse.json({ ok: false, motivo: "sessao_expirada" }, { status: 410 });
  await fecharSessaoRobo(sessao);
  return NextResponse.json({ ok: true });
}
