import { NextResponse } from "next/server";
import { sessaoAfiliado } from "@/lib/auth";
import { codigosDoAfiliado, listarVendas, vendaParaAfiliado } from "@/lib/consulta-vendas";
import { lerFiltroVendas } from "@/lib/filtro-vendas";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  const s = await sessaoAfiliado();
  if (!s) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  try {
    const filtro = lerFiltroVendas(new URL(req.url));
    // O recorte de afiliado vem só da sessão. Query string não escolhe código.
    filtro.codigos = await codigosDoAfiliado(s.afiliadoId);
    filtro.funil = "";
    const { vendas, erro } = await listarVendas(filtro);
    if (erro) return NextResponse.json({ ok: false, motivo: erro }, { status: 400 });
    return NextResponse.json({
      ok: true,
      vendas: vendas.map(vendaParaAfiliado),
    });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
