import { NextResponse } from "next/server";
import { sessaoAdmin } from "@/lib/auth";
import { eventosDasVendas, listarVendas } from "@/lib/consulta-vendas";
import { lerFiltroVendas } from "@/lib/filtro-vendas";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  try {
    const filtro = lerFiltroVendas(new URL(req.url));
    const { vendas, erro } = await listarVendas(filtro);
    if (erro) return NextResponse.json({ ok: false, motivo: erro }, { status: 400 });
    const eventos = await eventosDasVendas(vendas.map((v) => v.pedido));
    return NextResponse.json({ ok: true, vendas, eventos });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
