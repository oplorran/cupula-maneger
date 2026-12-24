import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Protocolo público usado pelos funis WhatsApp/Tinder.
 * Sem provedor WhatsApp nesta Manager, a resposta não trava o funil:
 * o número segue e a foto fica vazia.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ phone: string }> }) {
  const { phone } = await ctx.params;
  const digits = String(phone || "").replace(/\D/g, "");
  const res = NextResponse.json({
    registered: digits.length >= 8,
    picture: null,
    name: null,
  });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
