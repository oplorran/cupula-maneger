import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

const LAST_STEP = 7;
const JANELA_MIN = 15;

/**
 * Protocolo público do resgate de upsell.
 * O script /js/upsell-rescue.js consulta este contrato na thankyou e nos upN.
 * Step pago só entra quando vendas.produto (ou o slot) é up1..up7 / cu1..cu7.
 * Sem webhook Paggins, paid fica vazio e o resgate usa só as páginas vistas.
 */
export async function GET(req: Request) {
  await garantirSchema().catch(() => {});
  const u = new URL(req.url);
  const vid = String(u.searchParams.get("vid") || "").trim();
  if (!/^[A-Za-z0-9_.-]{6,80}$/.test(vid)) {
    return NextResponse.json({ ok: false, reason: "bad_vid" });
  }

  try {
    const eventos = await sql<{ page_url: string | null; page: string | null; criado_em: string }>(
      `SELECT page_url, page, criado_em::text
         FROM funnel_events
        WHERE visitor_id = $1
          AND criado_em > NOW() - INTERVAL '3 hours'
        ORDER BY criado_em ASC`,
      [vid],
    );

    const viewed: Record<number, string> = {};
    let prefix: "up" | "cu" | null = null;
    let lastStep = 0;
    let lastStepAt: string | null = null;
    let thankyouAt: string | null = null;

    for (const r of eventos) {
      const caminho = `${r.page_url || ""} ${r.page || ""}`;
      const m = /\/upsell\/(up|cu)(\d)/i.exec(caminho);
      if (m) {
        const n = Number(m[2]);
        prefix = m[1].toLowerCase() as "up" | "cu";
        if (!viewed[n]) viewed[n] = r.criado_em;
        lastStep = n;
        lastStepAt = r.criado_em;
      } else if (/\/upsell\/thankyou/i.test(caminho)) {
        thankyouAt = r.criado_em;
      }
    }

    const vendas = await sql<{ produto: string | null; status: string | null }>(
      `SELECT produto, status
         FROM vendas
        WHERE sck = $1
          AND criado_em > NOW() - INTERVAL '3 hours'`,
      [vid],
    );

    const paid = new Set<number>();
    for (const v of vendas) {
      if (String(v.status || "").toLowerCase() !== "approved") continue;
      const m = /^(?:upsell\/)?(?:up|cu)?([1-7])$/i.exec(String(v.produto || "").trim());
      if (m) paid.add(Number(m[1]));
    }

    const maxPaid = paid.size ? Math.max(...paid) : 0;
    const base = Math.max(lastStep, maxPaid);
    const ageSec = lastStepAt ? Math.round((Date.now() - new Date(lastStepAt).getTime()) / 1000) : null;
    const fresh = ageSec != null && ageSec <= JANELA_MIN * 60;
    let next: number | null = null;
    if (fresh && base >= 1 && base < LAST_STEP && !viewed[base + 1]) next = base + 1;

    const res = NextResponse.json({
      ok: true,
      enabled: true,
      prefix: prefix === "cu" ? "up" : prefix || "up",
      viewed: Object.keys(viewed).map(Number).sort((a, b) => a - b),
      paid: [...paid].sort((a, b) => a - b),
      lastStep,
      ageSec,
      thankyou: !!thankyouAt,
      next,
      frontPaymentMethod: null,
      currency: null,
    });
    res.headers.set("Cache-Control", "no-store");
    return res;
  } catch {
    return NextResponse.json({ ok: false, reason: "error" });
  }
}
