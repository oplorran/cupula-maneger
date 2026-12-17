import { NextResponse } from "next/server";
import { processarRetentativas } from "@/lib/capi";

export const dynamic = "force-dynamic";

/**
 * Reprocessa a fila de retentativas da CAPI.
 * Protegido por CRON_TOKEN (query `?token=` ou header `x-cron-token`).
 * Pode ser chamado por um agendador externo (a cada minuto) ou manualmente.
 */
export async function GET(req: Request) {
  const esperado = (process.env.CRON_TOKEN || "").trim();
  const u = new URL(req.url);
  const token = u.searchParams.get("token") || req.headers.get("x-cron-token") || "";
  if (esperado && token !== esperado) {
    return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  }
  try {
    const r = await processarRetentativas(Number(u.searchParams.get("limite") || 20) || 20);
    return NextResponse.json({ ok: true, ...r });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
