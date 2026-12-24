import { NextResponse } from "next/server";
import { sessaoAdmin, sessaoAfiliado } from "@/lib/auth";
import { afiliadoPodeVerEmblema, lerEmblema, type TipoConquista } from "@/lib/conquistas";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ tipo: string; id: string }> },
) {
  const admin = await sessaoAdmin();
  const afiliado = admin ? null : await sessaoAfiliado();
  if (!admin && !afiliado) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });

  const { tipo, id } = await params;
  if (tipo !== "marco" && tipo !== "desafio") {
    return NextResponse.json({ ok: false, motivo: "dados" }, { status: 400 });
  }
  const numero = Number(id);
  if (!numero) return NextResponse.json({ ok: false, motivo: "dados" }, { status: 400 });

  if (afiliado && !(await afiliadoPodeVerEmblema(tipo as TipoConquista, numero, afiliado.afiliadoId))) {
    return NextResponse.json({ ok: false, motivo: "nao_encontrado" }, { status: 404 });
  }

  const emblema = await lerEmblema(tipo as TipoConquista, numero);
  if (!emblema) return NextResponse.json({ ok: false, motivo: "nao_encontrado" }, { status: 404 });

  return new NextResponse(new Uint8Array(emblema.bytes), {
    headers: {
      "Content-Type": emblema.mime,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
