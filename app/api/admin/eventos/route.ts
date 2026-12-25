import { NextResponse } from "next/server";
import { sessaoAdmin } from "@/lib/auth";
import { listarEventosCapi } from "@/lib/consulta-eventos";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const u = new URL(req.url);
  const funil = String(u.searchParams.get("funil") || "").trim().toLowerCase();
  const event = String(u.searchParams.get("event") || "").trim();
  const pedido = String(u.searchParams.get("pedido") || "").trim();
  const q = String(u.searchParams.get("q") || "").trim().slice(0, 120);
  const resultado = String(u.searchParams.get("resultado") || "").trim();
  try {
    const filtrado = Boolean(q || funil || event || pedido || (resultado && resultado !== "todos"));
    const eventos = await listarEventosCapi({
      q,
      event,
      pedido,
      funil,
      resultado,
      limite: filtrado ? 500 : 200,
    });
    return NextResponse.json({ ok: true, eventos });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
