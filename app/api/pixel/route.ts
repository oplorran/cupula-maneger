import { NextResponse } from "next/server";
import { hostDaRequisicao, pixelDoHost, normalizarHost } from "@/lib/pixel-resolver";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

/**
 * Protocolo de integração (público): o funil pergunta o pixel do host.
 * Resposta: { ok, host, pixel_id, funil }. Nunca devolve o token.
 */
export async function GET(req: Request) {
  await garantirSchema().catch(() => {});
  const u = new URL(req.url);
  const host = normalizarHost(String(u.searchParams.get("host") || "")) || hostDaRequisicao(req);
  const px = host ? await pixelDoHost(host).catch(() => null) : null;
  const res = NextResponse.json({
    ok: true,
    host: host || null,
    pixel_id: px?.id || null,
  });
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
