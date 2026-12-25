import { NextResponse } from "next/server";
import { codigoDoDonoDoHost, hostDaRequisicao, pixelDaPagina, normalizarHost } from "@/lib/pixel-resolver";
import { tiktokIdDoHost } from "@/lib/tiktok";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

/**
 * Protocolo de integração (público): o funil pergunta o pixel da página.
 *
 * Query: host, funil, idioma, slot, aff, product_code.
 * Ordem: pixel do produto > pixel do domínio > pixel do produtor.
 * Resposta: { ok, host, pixel_id, tiktok_pixel_id, fonte, product_code, funil }.
 * Nunca devolve token.
 */
export async function GET(req: Request) {
  await garantirSchema().catch(() => {});
  const u = new URL(req.url);
  const host = normalizarHost(String(u.searchParams.get("host") || "")) || hostDaRequisicao(req);
  let aff = String(u.searchParams.get("aff") || u.searchParams.get("ref") || "").trim();
  if (!aff && host) aff = await codigoDoDonoDoHost(host).catch(() => "");
  const resolvido = await pixelDaPagina({
    host,
    funil: u.searchParams.get("funil"),
    idioma: u.searchParams.get("idioma") || u.searchParams.get("lang"),
    slot: u.searchParams.get("slot") || u.searchParams.get("produto"),
    aff,
    productCode: u.searchParams.get("product_code") || u.searchParams.get("productCode"),
    pagina: u.searchParams.get("pagina"),
  }).catch(() => ({ pixel: null, fonte: null, productCode: "" }));

  const tiktok = host ? await tiktokIdDoHost(host).catch(() => "") : "";
  const res = NextResponse.json({
    ok: true,
    host: host || null,
    pixel_id: resolvido.pixel?.id || null,
    tiktok_pixel_id: tiktok || null,
    fonte: resolvido.fonte,
    product_code: resolvido.productCode || null,
    funil: String(u.searchParams.get("funil") || "") || null,
  });
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
