import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { funilDoHost, hostDaRequisicao } from "@/lib/pixel-resolver";
import { lembrarDominioDoVisitante } from "@/lib/visitor-dominio";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

/** Protocolo de integração (público): jornada do visitante dentro do funil. */
export async function POST(req: Request) {
  await garantirSchema().catch(() => {});
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "";
  const host = hostDaRequisicao(req);
  const funil = String(b.funil || (await funilDoHost(host).catch(() => "")) || "").toLowerCase();
  const event = String(b.event || "").trim();
  if (!event) return NextResponse.json({ ok: false, motivo: "evento" }, { status: 400 });
  // RN030: amarra o visitante ao domínio real da visita. O host vem do header
  // repassado pelo proxy do funil (nunca do `funil` do corpo), e só grava se
  // for domínio de afiliado ativo. Falha aqui não pode derrubar o tracking.
  const visitorId = String(b.visitor_id || b.visitorId || "").trim();
  await lembrarDominioDoVisitante(visitorId, host).catch(() => false);
  try {
    await sql(
      `INSERT INTO funnel_events (visitor_id, event, page, page_url, funil, funnel_language, ip_address, fbc, fbp, metadata)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)`,
      [
        visitorId || null,
        event,
        String(b.page || "") || null,
        String(b.page_url || b.pageUrl || "") || null,
        funil || null,
        String(b.funnel_language || b.funnelLanguage || b.language || "en").toLowerCase(),
        ip || null,
        String(b.fbc || "") || null,
        String(b.fbp || "") || null,
        JSON.stringify(b.metadata && typeof b.metadata === "object" ? b.metadata : {}),
      ],
    );
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
