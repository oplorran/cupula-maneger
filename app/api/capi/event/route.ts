import { tratarCapi } from "@/lib/capi";

export const dynamic = "force-dynamic";

/** Protocolo de integração (público): o funil envia eventos para a Meta via CAPI. */
export async function POST(req: Request) {
  try {
    return await tratarCapi(req);
  } catch (erro) {
    console.error("[capi]", erro);
    return Response.json({ error: "Failed to send event" }, { status: 500 });
  }
}
