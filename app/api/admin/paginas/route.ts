import { NextResponse } from "next/server";
import { sessaoAdmin } from "@/lib/auth";
import { apagarPagina, listarPaginas, salvarPagina } from "@/lib/pagina-mapa";
import { caminhoDeCadastro } from "@/lib/pagina-funil";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const funil = new URL(req.url).searchParams.get("funil") || "";
  try {
    const paginas = await listarPaginas(funil);
    return NextResponse.json({ ok: true, paginas });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!(await sessaoAdmin())) return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    await garantirSchema();
    const funil = String(b.funil || "").trim().toLowerCase();
    if (!funil) return NextResponse.json({ ok: false, motivo: "funil" }, { status: 400 });
    const existe = await sql<{ id: string }>(`SELECT id FROM funis WHERE id = $1 LIMIT 1`, [funil]);
    if (!existe[0]) return NextResponse.json({ ok: false, motivo: "funil" }, { status: 404 });

    if (b.remover) {
      const caminho = caminhoDeCadastro(b.caminho);
      if (!caminho) return NextResponse.json({ ok: false, motivo: "caminho" }, { status: 400 });
      const r = await apagarPagina(funil, caminho);
      if (r === "com_checkout") return NextResponse.json({ ok: false, motivo: "pagina_com_checkout" }, { status: 409 });
      if (r === "ausente") return NextResponse.json({ ok: false, motivo: "ausente" }, { status: 404 });
      return NextResponse.json({ ok: true });
    }

    const caminho = caminhoDeCadastro(b.caminho);
    if (!caminho) return NextResponse.json({ ok: false, motivo: "caminho" }, { status: 400 });
    const nome = String(b.nome || "").trim();
    if (!nome) return NextResponse.json({ ok: false, motivo: "nome" }, { status: 400 });

    const atual = b.caminhoAtual ? caminhoDeCadastro(b.caminhoAtual) : "";
    if (!atual) {
      const ja = await listarPaginas(funil);
      if (ja.some((p) => p.caminho === caminho)) {
        return NextResponse.json({ ok: false, motivo: "pagina_em_uso" }, { status: 409 });
      }
    } else if (atual !== caminho) {
      const ja = await listarPaginas(funil);
      if (ja.some((p) => p.caminho === caminho)) {
        return NextResponse.json({ ok: false, motivo: "pagina_em_uso" }, { status: 409 });
      }
    }

    const salva = await salvarPagina({
      funil,
      caminho,
      nome,
      ordem: b.ordem === undefined || b.ordem === "" ? undefined : Number(b.ordem),
      caminhoAtual: atual || undefined,
    });
    if (!salva) return NextResponse.json({ ok: false, motivo: "dados" }, { status: 400 });
    return NextResponse.json({ ok: true, pagina: salva });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
