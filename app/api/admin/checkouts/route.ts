import { NextResponse } from "next/server";
import { sessaoAdmin } from "@/lib/auth";
import { apagarCheckoutLink, listarCheckoutLinks, salvarCheckoutLink } from "@/lib/checkout-mapa";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const funil = new URL(req.url).searchParams.get("funil") || "";
  try {
    const links = await listarCheckoutLinks(funil);
    return NextResponse.json({ ok: true, links });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    if (b.remover) {
      await apagarCheckoutLink(String(b.funil || ""), String(b.idioma || "en"), String(b.produto || "front"));
      return NextResponse.json({ ok: true });
    }
    const salvo = await salvarCheckoutLink({
      funil: String(b.funil || ""),
      idioma: String(b.idioma || "en"),
      produto: String(b.produto || "front"),
      link: String(b.link || ""),
    });
    if (!salvo) return NextResponse.json({ ok: false, motivo: "dados" }, { status: 400 });
    return NextResponse.json({ ok: true, link: salvo });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
