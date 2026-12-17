import { NextResponse } from "next/server";
import { sessaoAfiliado } from "@/lib/auth";
import { cifrar, decifrar } from "@/lib/cripto";
import { removerDominioCupula, publicarDominioProprio, verificarDominioCupula } from "@/lib/cupula-mcp";
import { sql } from "@/lib/db";
import { normalizarHost } from "@/lib/pixel-resolver";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function afiliadoDoUsuario(codigo?: string) {
  if (!codigo) return null;
  const rows = await sql<{ id: number; codigo: string; email: string }>(
    `SELECT id, codigo, email FROM afiliados WHERE codigo = $1 LIMIT 1`,
    [codigo],
  );
  return rows[0] || null;
}

async function listarDoAfiliado(afiliadoId: number) {
  const rows = await sql(
    `SELECT id, host, funil, status, cupula_id, nameservers, dns, pixel_id,
            (pixel_token IS NOT NULL AND pixel_token <> '') AS pixel_token_salvo,
            tiktok_pixel_id, criado_em
       FROM afiliado_dominios WHERE afiliado_id = $1 ORDER BY id`,
    [afiliadoId],
  );
  return rows.map((r) => ({
    id: Number(r.id),
    host: String(r.host),
    funil: String(r.funil),
    status: String(r.status || "pendente"),
    cupulaId: String(r.cupula_id || ""),
    nameservers: String(r.nameservers || "").split(/\n+/).filter(Boolean),
    dns: String(r.dns || ""),
    pixelId: String(r.pixel_id || ""),
    pixelTokenSalvo: Boolean(r.pixel_token_salvo),
    tiktokId: String(r.tiktok_pixel_id || ""),
    criadoEm: String(r.criado_em || ""),
  }));
}

export async function GET() {
  const s = await sessaoAfiliado();
  if (!s) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  try {
    await garantirSchema();
    const af = await afiliadoDoUsuario(s.codigo);
    if (!af) return NextResponse.json({ ok: false, motivo: "afiliado" }, { status: 404 });
    return NextResponse.json({ ok: true, dominios: await listarDoAfiliado(af.id) });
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
    const af = await afiliadoDoUsuario(s.codigo);
    if (!af) return NextResponse.json({ ok: false, motivo: "afiliado" }, { status: 404 });

    if (b.remover) {
      const row = await sql<{ cupula_id: string | null }>(
        `SELECT cupula_id FROM afiliado_dominios WHERE host = $1 AND afiliado_id = $2`,
        [host, af.id],
      );
      if (!row[0]) return NextResponse.json({ ok: false, motivo: "vazio" }, { status: 404 });
      if (row[0].cupula_id) await removerDominioCupula(row[0].cupula_id).catch(() => {});
      await sql(`DELETE FROM afiliado_dominios WHERE host = $1 AND afiliado_id = $2`, [host, af.id]);
      return NextResponse.json({ ok: true, dominios: await listarDoAfiliado(af.id) });
    }

    if (b.verificar) {
      const row = await sql<{ cupula_id: string | null; nameservers: string | null }>(
        `SELECT cupula_id, nameservers FROM afiliado_dominios WHERE host = $1 AND afiliado_id = $2`,
        [host, af.id],
      );
      if (!row[0]) return NextResponse.json({ ok: false, motivo: "vazio" }, { status: 404 });
      const chk = await verificarDominioCupula(row[0].cupula_id || "", host);
      const ns = chk.nameservers.length ? chk.nameservers.join("\n") : row[0].nameservers || "";
      await sql(
        `UPDATE afiliado_dominios SET status = $2, dns = $3, nameservers = $4, atualizado_em = now()
          WHERE host = $1 AND afiliado_id = $5`,
        [host, chk.ativo ? "ativo" : "pendente", chk.status || (chk.ativo ? "active" : "pending"), ns, af.id],
      );
      return NextResponse.json({ ok: true, ativo: chk.ativo, dominios: await listarDoAfiliado(af.id) });
    }

    if (b.pixels) {
      const pid = String(b.pixelId || "").trim();
      if (pid && !/^\d{10,20}$/.test(pid)) return NextResponse.json({ ok: false, motivo: "pixel" }, { status: 400 });
      const temToken = Object.prototype.hasOwnProperty.call(b, "pixelToken");
      const token = temToken ? String(b.pixelToken || "").trim() : "";
      const tokenCifrado = token ? cifrar(token) : "";
      await sql(
        `UPDATE afiliado_dominios
            SET pixel_id = $2,
                pixel_token = CASE WHEN $3 = '' THEN pixel_token ELSE $3 END,
                atualizado_em = now()
          WHERE host = $1 AND afiliado_id = $4`,
        [host, pid || null, tokenCifrado, af.id],
      );
      return NextResponse.json({ ok: true, dominios: await listarDoAfiliado(af.id) });
    }

    if (!host || !/^[a-z0-9.-]+$/.test(host) || host.includes("..") || !host.includes(".")) {
      return NextResponse.json({ ok: false, motivo: "formato" }, { status: 400 });
    }
    const funil = String(b.funil || "").trim().toLowerCase();
    if (!funil) return NextResponse.json({ ok: false, motivo: "funil" }, { status: 400 });
    const funilOk = await sql(`SELECT 1 FROM funis WHERE id = $1 AND ativo = true LIMIT 1`, [funil]);
    if (!funilOk.length) return NextResponse.json({ ok: false, motivo: "funil" }, { status: 400 });

    const emUso = await sql(`SELECT 1 FROM afiliado_dominios WHERE lower(host) = $1 LIMIT 1`, [host]);
    if (emUso.length) return NextResponse.json({ ok: false, motivo: "em_uso" }, { status: 409 });
    const noSistema = await sql(`SELECT 1 FROM dominios_sistema WHERE lower(host) = $1 LIMIT 1`, [host]);
    if (noSistema.length) return NextResponse.json({ ok: false, motivo: "em_uso" }, { status: 409 });

    let cupula;
    try {
      cupula = await publicarDominioProprio(host);
    } catch (erro) {
      console.error("[afiliado-dominios] cupula", erro instanceof Error ? erro.message : erro);
      return NextResponse.json({ ok: false, motivo: "cupula" }, { status: 502 });
    }
    const dns = cupula.dns || cupula.status || "pending";
    const status = /active|ativo/i.test(dns) ? "ativo" : "pendente";
    await sql(
      `INSERT INTO afiliado_dominios (afiliado_id, host, funil, status, cupula_id, nameservers, dns)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [af.id, host, funil, status, cupula.id || null, cupula.nameservers.join("\n") || null, dns],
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
    const af = await afiliadoDoUsuario(s.codigo);
    if (!af) return NextResponse.json({ ok: false, motivo: "afiliado" }, { status: 404 });
    const rows = await sql<{ pixel_token: string }>(
      `SELECT pixel_token FROM afiliado_dominios WHERE host = $1 AND afiliado_id = $2`,
      [normalizarHost(String(b.host || "")), af.id],
    );
    return NextResponse.json({ ok: true, temToken: Boolean(decifrar(rows[0]?.pixel_token || "")) });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
