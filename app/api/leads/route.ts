import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { funilDoHost, hostDaRequisicao } from "@/lib/pixel-resolver";
import { lembrarDominioDoVisitante } from "@/lib/visitor-dominio";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

/** Protocolo de integração (público): lead capturado pelo funil. */
export async function POST(req: Request) {
  await garantirSchema().catch(() => {});
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "";
  const host = hostDaRequisicao(req);
  const funil = String(b.funil || (await funilDoHost(host).catch(() => "")) || "").toLowerCase();
  const email = String(b.email || "").trim().toLowerCase() || null;
  if (!email && !b.phone) return NextResponse.json({ ok: false, motivo: "vazio" }, { status: 400 });
  // RN030: reforço barato da amarração visitante->domínio (mesmo host/visitante
  // do /api/track); falha não derruba o lead.
  const visitorId = String(b.visitor_id || b.visitorId || "").trim();
  await lembrarDominioDoVisitante(visitorId, host).catch(() => false);
  try {
    await sql(
      `INSERT INTO leads (visitor_id, name, email, phone, country, ip_address, funil, funnel_language, fbc, fbp,
                          utm_source, utm_medium, utm_campaign, utm_content, utm_term)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [
        visitorId || null,
        String(b.name || "").trim() || null,
        email,
        String(b.phone || "").trim() || null,
        String(b.country || "").trim() || null,
        ip || null,
        funil || null,
        String(b.funnel_language || b.funnelLanguage || b.language || "en").toLowerCase(),
        String(b.fbc || "") || null,
        String(b.fbp || "") || null,
        String(b.utm_source || "") || null,
        String(b.utm_medium || "") || null,
        String(b.utm_campaign || "") || null,
        String(b.utm_content || "") || null,
        String(b.utm_term || "") || null,
      ],
    );
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
