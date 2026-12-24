import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

const PAGO = /(fb|face|ig|insta|meta|google|gads|adwords|tiktok|tt|kwai|bing|cpc|ppc|paid|ads)/i;

/**
 * Protocolo público do upsell Perfect Pay.
 * Sem venda aprovada, devolve review e a página mostra o preço.
 * E-mail sozinho na URL não prova compra.
 */
export async function GET(req: Request) {
  await garantirSchema().catch(() => {});
  const u = new URL(req.url);
  const ppayId = String(u.searchParams.get("ppayId") || "").trim();
  const mtzId = String(u.searchParams.get("mtzId") || u.searchParams.get("venda") || "").trim();
  const email = String(u.searchParams.get("email") || "").trim().toLowerCase();

  const review = () => {
    const res = NextResponse.json({ mode: "review" });
    res.headers.set("Cache-Control", "no-store");
    return res;
  };

  try {
    let venda: { email: string | null; sck: string | null; status: string | null } | undefined;

    if (ppayId) {
      const rows = await sql<{ email: string | null; sck: string | null; status: string | null }>(
        `SELECT email, sck, status FROM vendas
          WHERE pedido = $1 OR pedido = $2 OR codigo = $1
          ORDER BY atualizado_em DESC LIMIT 1`,
        [ppayId, "PP_" + ppayId],
      );
      venda = rows[0];
    }
    if (!venda && mtzId) {
      const rows = await sql<{ email: string | null; sck: string | null; status: string | null }>(
        `SELECT email, sck, status FROM vendas
          WHERE pedido = $1 OR codigo = $1
          ORDER BY atualizado_em DESC LIMIT 1`,
        [mtzId],
      );
      venda = rows[0];
    }
    if (!venda && email && (ppayId || mtzId)) {
      const rows = await sql<{ email: string | null; sck: string | null; status: string | null }>(
        `SELECT email, sck, status FROM vendas
          WHERE lower(email) = $1 AND status = 'approved'
          ORDER BY atualizado_em DESC LIMIT 1`,
        [email],
      );
      venda = rows[0];
    }

    if (!venda || String(venda.status || "").toLowerCase() !== "approved") return review();

    const vid = String(venda.sck || "").trim();
    const mail = String(venda.email || email || "").trim().toLowerCase();
    const leads = await sql<{ fbc: string | null; fbp: string | null; utm_source: string | null; utm_medium: string | null }>(
      `SELECT fbc, fbp, utm_source, utm_medium FROM leads
        WHERE ($1 <> '' AND visitor_id = $1) OR ($2 <> '' AND lower(email) = $2)
        ORDER BY atualizado_em DESC LIMIT 1`,
      [vid, mail],
    );
    const lead = leads[0];
    const sinal =
      !!(lead && (lead.fbc || lead.fbp)) ||
      !!(lead && PAGO.test(String(lead.utm_source || "") + " " + String(lead.utm_medium || "")));

    const res = NextResponse.json({ mode: sinal || !!ppayId || !!mtzId ? "customer" : "review" });
    res.headers.set("Cache-Control", "no-store");
    return res;
  } catch {
    return review();
  }
}
