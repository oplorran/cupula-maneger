import { tratarTikTok } from "@/lib/tiktok";

export const dynamic = "force-dynamic";

/** Protocolo de integração (público): o funil envia eventos para o TikTok. */
export async function POST(req: Request) {
  try {
    return await tratarTikTok(req);
  } catch (erro) {
    console.error("[tiktok]", erro);
    return Response.json({ ok: false, error: "Failed to send event" }, { status: 500 });
  }
}
