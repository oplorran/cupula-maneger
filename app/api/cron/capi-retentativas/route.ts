import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { processarRetentativas } from "@/lib/capi";
import { sql } from "@/lib/db";
import { expurgarVisitorDominios } from "@/lib/visitor-dominio";

export const dynamic = "force-dynamic";

/**
 * Reprocessa a fila de retentativas da CAPI.
 *
 * Exige CRON_TOKEN (header `x-cron-token` e, por compatibilidade com agendador
 * que só monta URL, `?token=`). Sem o token configurado responde 503 em vez de
 * abrir: o processamento é sequencial e caro, então GET anônimo derruba a fila
 * se rodar repetido.
 */
function tokenConfere(recebido: string, esperado: string): boolean {
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function GET(req: Request) {
  const esperado = (process.env.CRON_TOKEN || "").trim();
  if (!esperado) return NextResponse.json({ ok: false, motivo: "cron_token_nao_configurado" }, { status: 503 });

  const u = new URL(req.url);
  const token = req.headers.get("x-cron-token") || u.searchParams.get("token") || "";
  if (!tokenConfere(token, esperado)) {
    return NextResponse.json({ ok: false, motivo: "auth" }, { status: 401 });
  }

  // Teto: cada item é um fetch sequencial. `?limite=100000` prendia a função.
  const pedido = Number(u.searchParams.get("limite") || 20);
  const limite = Math.min(200, Math.max(1, Number.isFinite(pedido) ? Math.trunc(pedido) : 20));

  try {
    // Expurgo junto do cron: `webhook_logs` guarda o corpo cru de cada POST e
    // cresce sem teto (o painel só olha os recentes). 30 dias é o suficiente
    // para investigar uma venda e manter a tabela navegável.
    const expirados = await sql<{ id: number }>(
      `DELETE FROM webhook_logs WHERE criado_em < now() - interval '30 days' RETURNING id`,
    );
    // RN034: vínculo visitante->domínio fora da janela de retenção. Venda já
    // persistida mantém o `host_pixel` (RN035), então expurgar não muda pixel.
    const vinculosExpirados = await expurgarVisitorDominios().catch(() => 0);
    const r = await processarRetentativas(limite);
    return NextResponse.json({ ok: true, expurgados: expirados.length, vinculosExpirados, ...r });
  } catch {
    return NextResponse.json({ ok: false, motivo: "banco" }, { status: 500 });
  }
}
