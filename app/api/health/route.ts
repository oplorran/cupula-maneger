import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await garantirSchema();
    const [r] = await sql<{ agora: string }>(`SELECT now()::text AS agora`);
    return NextResponse.json({ ok: true, servico: "cupula-manager", banco: "ok", agora: r.agora });
  } catch (erro) {
    return NextResponse.json(
      { ok: false, servico: "cupula-manager", banco: "erro", erro: erro instanceof Error ? erro.message : "" },
      { status: 503 },
    );
  }
}
