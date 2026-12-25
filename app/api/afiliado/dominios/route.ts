import { NextResponse } from "next/server";
import { afiliadoPodeFunil, siteCupulaDoFunil } from "@/lib/afiliado-funis";
import { sessaoAfiliado } from "@/lib/auth";
import { cifrar, decifrar } from "@/lib/cripto";
import { cadastrarUrlCupula, removerDominioCupula, removerUrlCupula, publicarDominioProprio } from "@/lib/cupula-mcp";
import { sincronizarDominioDoAfiliado } from "@/lib/dominio-status";
import { dominioAtivoNaCupula, dominioLigadoAoSite, statusDominioPublicado } from "@/lib/dominio-status-regra";
import { sql } from "@/lib/db";
import { normalizarHost } from "@/lib/pixel-resolver";
import { garantirSchema } from "@/lib/schema";

function respostaDaCupula(erro: unknown) {
  const msg = erro instanceof Error ? erro.message : "";
  if (msg === "cupula_site_ocupado") return NextResponse.json({ ok: false, motivo: "em_uso" }, { status: 409 });
  if (msg === "cupula_site") return NextResponse.json({ ok: false, motivo: "sem_site" }, { status: 400 });
  return NextResponse.json({ ok: false, motivo: "cupula" }, { status: 502 });
}

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function listarDoAfiliado(afiliadoId: number) {
  const rows = await sql(
    `SELECT id, host, funil, status, cupula_id, nameservers, dns, pixel_id,
            (pixel_token IS NOT NULL AND pixel_token <> '') AS pixel_token_salvo,
            tiktok_pixel_id,
            (tiktok_token IS NOT NULL AND tiktok_token <> '') AS tiktok_token_salvo,
            criado_em
       FROM afiliado_dominios WHERE afiliado_id = $1 ORDER BY id`,
    [afiliadoId],
  );
  return rows.map((r) => ({
    id: Number(r.id),
    host: String(r.host),
    funil: r.funil ? String(r.funil) : "",
    status: String(r.status || "pendente"),
    cupulaId: String(r.cupula_id || ""),
    nameservers: String(r.nameservers || "").split(/\n+/).filter(Boolean),
    dns: String(r.dns || ""),
    pixelId: String(r.pixel_id || ""),
    pixelTokenSalvo: Boolean(r.pixel_token_salvo),
    tiktokId: String(r.tiktok_pixel_id || ""),
    tiktokTokenSalvo: Boolean(r.tiktok_token_salvo),
    criadoEm: String(r.criado_em || ""),
  }));
}

export async function GET() {
  const s = await sessaoAfiliado();
  if (!s) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  try {
    await garantirSchema();
    return NextResponse.json({ ok: true, dominios: await listarDoAfiliado(s.afiliadoId) });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const s = await sessaoAfiliado();
  if (!s) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const host = normalizarHost(String(b.host || ""));
  try {
    await garantirSchema();
    const af = { id: s.afiliadoId };

    if (b.remover) {
      const row = await sql<{ cupula_id: string | null; funil: string | null }>(
        `SELECT cupula_id, funil FROM afiliado_dominios WHERE host = $1 AND afiliado_id = $2`,
        [host, af.id],
      );
      if (!row[0]) return NextResponse.json({ ok: false, motivo: "vazio" }, { status: 404 });
      if (row[0].cupula_id) await removerDominioCupula(row[0].cupula_id).catch(() => {});
      const slugSite = await siteCupulaDoFunil(String(row[0].funil || ""));
      if (slugSite) await removerUrlCupula(slugSite, `https://${host}/`).catch(() => {});
      await sql(`DELETE FROM afiliado_dominios WHERE host = $1 AND afiliado_id = $2`, [host, af.id]);
      return NextResponse.json({ ok: true, dominios: await listarDoAfiliado(af.id) });
    }

    if (b.verificar) {
      const row = await sql<{ cupula_id: string | null; nameservers: string | null; funil: string | null }>(
        `SELECT cupula_id, nameservers, funil FROM afiliado_dominios WHERE host = $1 AND afiliado_id = $2`,
        [host, af.id],
      );
      if (!row[0]) return NextResponse.json({ ok: false, motivo: "vazio" }, { status: 404 });
      let chk;
      try {
        chk = await sincronizarDominioDoAfiliado(af.id, host);
      } catch (erro) {
        console.error("[afiliado-dominios] verificar", erro instanceof Error ? erro.message : erro);
        return respostaDaCupula(erro);
      }
      if (!chk) return NextResponse.json({ ok: false, motivo: "vazio" }, { status: 404 });
      return NextResponse.json({ ok: true, ativo: chk.ativo, dominios: await listarDoAfiliado(af.id) });
    }

    if (b.pixels) {
      const pid = String(b.pixelId || "").trim();
      if (pid && !/^\d{10,20}$/.test(pid)) return NextResponse.json({ ok: false, motivo: "pixel" }, { status: 400 });
      // Token vazio aqui significa "manter o salvo"; token novo tem de ter cara
      // de token. Sem pixel salvo, nao ha par valido e o dominio fica mudo.
      const temToken = Object.prototype.hasOwnProperty.call(b, "pixelToken");
      const token = temToken ? String(b.pixelToken || "").trim() : "";
      if (token && token.length < 20) return NextResponse.json({ ok: false, motivo: "token" }, { status: 400 });

      const atual = await sql<{
        pixel_id: string | null;
        pixel_token: string | null;
        tiktok_pixel_id: string | null;
        tiktok_token: string | null;
      }>(
        `SELECT pixel_id, pixel_token, tiktok_pixel_id, tiktok_token FROM afiliado_dominios WHERE host = $1 AND afiliado_id = $2`,
        [host, af.id],
      );
      if (!atual[0]) return NextResponse.json({ ok: false, motivo: "vazio" }, { status: 404 });
      const pixelFinal = pid || String(atual[0].pixel_id || "");
      const tokenFinal = token ? cifrar(token) : String(atual[0].pixel_token || "");
      if (pixelFinal && !tokenFinal) return NextResponse.json({ ok: false, motivo: "token" }, { status: 400 });
      if (tokenFinal && !pixelFinal) return NextResponse.json({ ok: false, motivo: "pixel" }, { status: 400 });

      const tiktokId = String(b.tiktokId || b.tiktok_pixel_id || "").trim();
      const tiktokTokenBruto = Object.prototype.hasOwnProperty.call(b, "tiktokToken")
        ? String(b.tiktokToken || "").trim()
        : "";
      const tiktokIdFinal = tiktokId || String(atual[0].tiktok_pixel_id || "");
      const tiktokTokenFinal = tiktokTokenBruto ? cifrar(tiktokTokenBruto) : String(atual[0].tiktok_token || "");

      await sql(
        `UPDATE afiliado_dominios
            SET pixel_id = $2,
                pixel_token = $3,
                tiktok_pixel_id = $5,
                tiktok_token = $6,
                atualizado_em = now()
          WHERE host = $1 AND afiliado_id = $4`,
        [host, pixelFinal || null, tokenFinal || null, af.id, tiktokIdFinal || null, tiktokTokenFinal || null],
      );
      return NextResponse.json({ ok: true, dominios: await listarDoAfiliado(af.id) });
    }

    // Pixel do produto é a fonte principal. No domínio, pixel/token da Meta
    // ficam opcionais (legado). TikTok continua no host neste ciclo.
    const pid = String(b.pixelId || "").trim();
    const tokenBruto = String(b.pixelToken || "").trim();
    if (pid && !/^\d{10,20}$/.test(pid)) return NextResponse.json({ ok: false, motivo: "pixel" }, { status: 400 });
    if (tokenBruto && tokenBruto.length < 20) return NextResponse.json({ ok: false, motivo: "token" }, { status: 400 });
    if (pid && !tokenBruto) return NextResponse.json({ ok: false, motivo: "token" }, { status: 400 });
    if (tokenBruto && !pid) return NextResponse.json({ ok: false, motivo: "pixel" }, { status: 400 });

    if (!host || !/^[a-z0-9.-]+$/.test(host) || host.includes("..") || !host.includes(".")) {
      return NextResponse.json({ ok: false, motivo: "formato" }, { status: 400 });
    }
    const funil = String(b.funil || "").trim().toLowerCase();
    if (!funil) return NextResponse.json({ ok: false, motivo: "funil" }, { status: 400 });
    const funilOk = await sql<{ site_cupula: string | null }>(
      `SELECT site_cupula FROM funis WHERE id = $1 AND ativo = true LIMIT 1`,
      [funil],
    );
    if (!funilOk.length) return NextResponse.json({ ok: false, motivo: "funil" }, { status: 400 });
    const slugSite = String(funilOk[0].site_cupula || "").trim();
    if (!slugSite) return NextResponse.json({ ok: false, motivo: "sem_site" }, { status: 400 });
    // Registrar domínio para funil que o afiliado não tem liberado gerava um
    // domínio inútil: o gateway barra o acesso e o link dele não abre.
    if (!(await afiliadoPodeFunil(af.id, funil))) {
      return NextResponse.json({ ok: false, motivo: "funil_nao_liberado" }, { status: 403 });
    }

    const emUso = await sql(`SELECT 1 FROM afiliado_dominios WHERE lower(host) = $1 LIMIT 1`, [host]);
    if (emUso.length) return NextResponse.json({ ok: false, motivo: "em_uso" }, { status: 409 });
    const noSistema = await sql(`SELECT 1 FROM dominios_sistema WHERE lower(host) = $1 LIMIT 1`, [host]);
    if (noSistema.length) return NextResponse.json({ ok: false, motivo: "em_uso" }, { status: 409 });

    let cupula;
    try {
      // O site na Cúpula tem slug próprio (`insta-funnel-molde`, não `insta`).
      // Sem isso o domínio era anexado ao painel ou ficava solto.
      cupula = await publicarDominioProprio(host, slugSite);
    } catch (erro) {
      console.error("[afiliado-dominios] cupula", erro instanceof Error ? erro.message : erro);
      return respostaDaCupula(erro);
    }
    if (!dominioLigadoAoSite(cupula.site, slugSite)) {
      return NextResponse.json({ ok: false, motivo: "cupula" }, { status: 502 });
    }
    try {
      await cadastrarUrlCupula(slugSite, `https://${host}/`);
    } catch (erro) {
      console.error("[afiliado-dominios] cadastrar_url", erro instanceof Error ? erro.message : erro);
    }
    const dns = cupula.dns || cupula.status || "pending";
    const status = statusDominioPublicado(dominioAtivoNaCupula(dns), true);
    const tiktokId = String(b.tiktokId || b.tiktok_pixel_id || "").trim();
    const tiktokTokenBruto = String(b.tiktokToken || b.tiktok_token || "").trim();
    await sql(
      `INSERT INTO afiliado_dominios (afiliado_id, host, funil, status, cupula_id, nameservers, dns, pixel_id, pixel_token, tiktok_pixel_id, tiktok_token)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        af.id,
        host,
        funil,
        status,
        cupula.id || null,
        cupula.nameservers.join("\n") || null,
        dns,
        pid || null,
        tokenBruto ? cifrar(tokenBruto) : null,
        tiktokId || null,
        tiktokTokenBruto ? cifrar(tiktokTokenBruto) : null,
      ],
    );
    return NextResponse.json({ ok: true, host, status, nameservers: cupula.nameservers, dominios: await listarDoAfiliado(af.id) });
  } catch (erro) {
    console.error("[afiliado-dominios]", erro instanceof Error ? erro.message : erro);
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  // leitura interna do token (nunca enviado ao cliente por GET)
  const s = await sessaoAfiliado();
  if (!s) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { host?: string };
  try {
    const rows = await sql<{ pixel_token: string }>(
      `SELECT pixel_token FROM afiliado_dominios WHERE host = $1 AND afiliado_id = $2`,
      [normalizarHost(String(b.host || "")), s.afiliadoId],
    );
    return NextResponse.json({ ok: true, temToken: Boolean(decifrar(rows[0]?.pixel_token || "")) });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
