import { NextResponse } from "next/server";
import { sessaoAdmin } from "@/lib/auth";
import { cifrar } from "@/lib/cripto";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";
import { publicarDominioProprio, removerDominioCupula, verificarDominioCupula } from "@/lib/cupula-mcp";
import { normalizarHost } from "@/lib/pixel-resolver";

export const dynamic = "force-dynamic";

async function listar() {
  const rows = await sql(
    `SELECT id, host, status, cupula_id, nameservers, dns, pixel_id,
            (pixel_token IS NOT NULL AND pixel_token <> '') AS pixel_token_salvo,
            funil, para_afiliados, criado_em
       FROM dominios_sistema ORDER BY id`,
  );
  return rows.map((r) => ({
    id: Number(r.id),
    host: String(r.host),
    status: String(r.status || "pendente"),
    cupulaId: String(r.cupula_id || ""),
    nameservers: String(r.nameservers || "").split(/\n+/).filter(Boolean),
    dns: String(r.dns || ""),
    pixelId: String(r.pixel_id || ""),
    pixelTokenSalvo: Boolean(r.pixel_token_salvo),
    funil: String(r.funil || ""),
    paraAfiliados: Boolean(r.para_afiliados),
    criadoEm: String(r.criado_em || ""),
  }));
}

export async function GET() {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  try {
    await garantirSchema();
    return NextResponse.json({ ok: true, dominios: await listar() });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const host = normalizarHost(String(b.host || ""));
  try {
    await garantirSchema();
    if (b.remover) {
      const row = await sql<{ cupula_id: string | null }>(`SELECT cupula_id FROM dominios_sistema WHERE host = $1`, [host]);
      if (row[0]?.cupula_id) await removerDominioCupula(row[0].cupula_id).catch(() => {});
      await sql(`DELETE FROM dominios_sistema WHERE host = $1`, [host]);
      return NextResponse.json({ ok: true, dominios: await listar() });
    }
    if (b.verificar) {
      const row = await sql<{ cupula_id: string | null; nameservers: string | null }>(
        `SELECT cupula_id, nameservers FROM dominios_sistema WHERE host = $1`,
        [host],
      );
      if (!row[0]) return NextResponse.json({ ok: false, motivo: "vazio" }, { status: 404 });
      const chk = await verificarDominioCupula(row[0].cupula_id || "", host);
      const ns = chk.nameservers.length ? chk.nameservers.join("\n") : row[0].nameservers || "";
      await sql(`UPDATE dominios_sistema SET status = $2, dns = $3, nameservers = $4, atualizado_em = now() WHERE host = $1`, [
        host, chk.ativo ? "ativo" : "pendente", chk.status || (chk.ativo ? "active" : "pending"), ns,
      ]);
      return NextResponse.json({ ok: true, ativo: chk.ativo, dominios: await listar() });
    }
    if (b.pixels) {
      const pid = String(b.pixelId || "").trim();
      if (pid && !/^\d{10,20}$/.test(pid)) return NextResponse.json({ ok: false, motivo: "pixel" }, { status: 400 });
      const temToken = Object.prototype.hasOwnProperty.call(b, "pixelToken");
      const token = temToken ? String(b.pixelToken || "").trim() : undefined;
      await sql(
        `UPDATE dominios_sistema
            SET pixel_id = $2,
                pixel_token = CASE WHEN $3::text IS NULL THEN pixel_token WHEN $3 = '' THEN pixel_token ELSE $3 END,
                atualizado_em = now()
          WHERE host = $1`,
        [host, pid || null, token === undefined ? null : cifrar(token)],
      ).catch(async () => {
        // token vazio nao apaga o existente
        await sql(`UPDATE dominios_sistema SET pixel_id = $2, pixel_token = COALESCE($3, pixel_token), atualizado_em = now() WHERE host = $1`, [
          host, pid || null, token ? cifrar(token) : null,
        ]);
      });
      return NextResponse.json({ ok: true, dominios: await listar() });
    }
    if (typeof b.paraAfiliados === "boolean") {
      await sql(`UPDATE dominios_sistema SET para_afiliados = $2, atualizado_em = now() WHERE host = $1`, [host, b.paraAfiliados]);
      return NextResponse.json({ ok: true, dominios: await listar() });
    }
    if (!host || !/^[a-z0-9.-]+$/.test(host) || host.includes("..")) {
      return NextResponse.json({ ok: false, motivo: "formato" }, { status: 400 });
    }
    const slugFunil = String(b.funil || "").trim().toLowerCase();
    // Slug livre ia para `anexar_dominio` e não batia com site nenhum. Só funil
    // cadastrado e ativo serve, como na rota do afiliado.
    if (slugFunil) {
      const funilOk = await sql(`SELECT 1 FROM funis WHERE id = $1 AND ativo = true LIMIT 1`, [slugFunil]);
      if (!funilOk.length) return NextResponse.json({ ok: false, motivo: "funil" }, { status: 400 });
    }
    let cupula;
    try {
      // `b.funil` é o slug do funil; o site da Cúpula tem slug próprio, então
      // sem isso o domínio era anexado ao site do painel e abria o painel.
      cupula = await publicarDominioProprio(host, slugFunil);
    } catch (erro) {
      console.error("[dominios-admin] cupula", erro instanceof Error ? erro.message : erro);
      return NextResponse.json({ ok: false, motivo: "cupula" }, { status: 502 });
    }
    const dns = cupula.dns || cupula.status || "pending";
    const status = /active|ativo/i.test(dns) ? "ativo" : "pendente";
    await sql(
      `INSERT INTO dominios_sistema (host, status, cupula_id, nameservers, dns, funil)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (host) DO UPDATE SET
         status = EXCLUDED.status,
         cupula_id = COALESCE(NULLIF(EXCLUDED.cupula_id, ''), dominios_sistema.cupula_id),
         nameservers = COALESCE(NULLIF(EXCLUDED.nameservers, ''), dominios_sistema.nameservers),
         dns = COALESCE(NULLIF(EXCLUDED.dns, ''), dominios_sistema.dns),
         funil = COALESCE(NULLIF(EXCLUDED.funil, ''), dominios_sistema.funil),
         atualizado_em = now()`,
      [host, status, cupula.id || null, cupula.nameservers.join("\n") || null, dns, String(b.funil || "").trim() || null],
    );
    return NextResponse.json({ ok: true, host, status, nameservers: cupula.nameservers, dominios: await listar() });
  } catch (erro) {
    console.error("[dominios-admin]", erro instanceof Error ? erro.message : erro);
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
