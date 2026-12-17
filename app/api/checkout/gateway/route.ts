import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { linkDoCheckout } from "@/lib/checkout-mapa";
import { aplicarCodigo, plataformaDoLink } from "@/lib/plataforma";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

/**
 * Protocolo de integração (público): o funil pede o checkout da página.
 * GET /api/checkout/gateway?funil=&idioma=&slot=&aff=
 * Resposta: { ok, funil, idioma, slot, url, plataforma, aff_aplicado, checkout }
 *  - `url` já traz o código do afiliado no parâmetro certo da plataforma.
 *  - Se não houver afiliado/código, devolve o link puro do banco.
 */
export async function GET(req: Request) {
  await garantirSchema().catch(() => {});
  const u = new URL(req.url);
  const funil = String(u.searchParams.get("funil") || "").trim().toLowerCase();
  const idioma = String(u.searchParams.get("idioma") || "en").trim().toLowerCase() || "en";
  const slot = String(u.searchParams.get("slot") || u.searchParams.get("produto") || "front").trim().toLowerCase();
  const aff = String(u.searchParams.get("aff") || u.searchParams.get("ref") || "").trim();
  const upsell = u.searchParams.get("upsell") === "1";

  if (!funil) {
    return NextResponse.json({ ok: false, motivo: "funil" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  let linha = await linkDoCheckout(funil, idioma, slot);
  if (!linha) linha = await linkDoCheckout(funil, "en", slot);
  if (!linha) {
    return NextResponse.json(
      { ok: false, motivo: "checkout_nao_encontrado", funil, idioma, slot },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  let codigo = "";
  if (aff) {
    const rows = await sql<{ codigo: string; codigo_perfectpay: string | null }>(
      `SELECT codigo, codigo_perfectpay FROM afiliados WHERE codigo = $1 AND ativo = true LIMIT 1`,
      [aff.toUpperCase()],
    );
    if (rows[0]) {
      const plat = plataformaDoLink(linha.link);
      if (plat === "perfectpay" && rows[0].codigo_perfectpay) codigo = rows[0].codigo_perfectpay;
      else if (plat === "paggins") codigo = rows[0].codigo;
      else codigo = rows[0].codigo;
    }
  }

  const url = codigo ? aplicarCodigo(linha.link, codigo, upsell || slot.startsWith("up")) : linha.link;
  const res = NextResponse.json({
    ok: true,
    funil,
    idioma,
    slot,
    url,
    plataforma: linha.plataforma,
    parametro: linha.parametro,
    aff_aplicado: Boolean(codigo),
    checkout: { funil: linha.funil, idioma: linha.idioma, produto: linha.produto, link: linha.link },
  });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
