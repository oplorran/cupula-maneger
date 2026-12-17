import { NextResponse } from "next/server";
import { compraNoCapi } from "@/lib/capi";
import { sql } from "@/lib/db";
import { lerPedidoPerfect } from "@/lib/perfectpay";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    status: "ok",
    message: "Webhook Perfect Pay. Envie POST com o JSON da transacao.",
    timestamp: new Date().toISOString(),
  });
}

export async function POST(req: Request) {
  const raw = await req.text();
  let payload: Record<string, unknown> = {};
  try {
    payload = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    payload = {};
  }
  const headers = Object.fromEntries(req.headers.entries());
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "";

  await sql(
    `INSERT INTO webhook_logs (plataforma, raw, payload, headers, ip) VALUES ('perfectpay', $1, $2::jsonb, $3::jsonb, $4)`,
    [raw.slice(0, 200_000), raw ? JSON.stringify(payload) : null, JSON.stringify(headers), ip || null],
  ).catch(() => {});

  const esperado = (process.env.PERFECTPAY_WEBHOOK_TOKEN || "").trim();
  if (esperado) {
    const token = String(payload.token || payload.api_token || "");
    if (token !== esperado) {
      return NextResponse.json({ error: "Invalid webhook token" }, { status: 403 });
    }
  }

  const pedido = lerPedidoPerfect(payload);
  if (pedido.teste) return NextResponse.json({ ok: true, received: true, test: true });
  if (!pedido.email && !pedido.pedido) {
    return NextResponse.json({ ok: true, received: true, skipped: "empty" });
  }

  try {
    await garantirSchema();

    // Idempotência: Purchase aprovada ja processada nao dispara de novo.
    if (pedido.status === "approved") {
      const ja = await sql<{ status: string }>(
        `SELECT status FROM vendas WHERE pedido = $1 AND status = 'approved' LIMIT 1`,
        [pedido.pedido],
      );
      if (ja.length) return NextResponse.json({ ok: true, received: true, deduped: true });
    }

    await sql(
      `INSERT INTO vendas (pedido, codigo, email, nome, telefone, produto, valor, comissao, moeda, status, evento, funil, idioma, url, payload)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb)
       ON CONFLICT (pedido) DO UPDATE SET
         status = EXCLUDED.status,
         valor = EXCLUDED.valor,
         comissao = EXCLUDED.comissao,
         codigo = COALESCE(EXCLUDED.codigo, vendas.codigo),
         email = COALESCE(EXCLUDED.email, vendas.email),
         nome = COALESCE(EXCLUDED.nome, vendas.nome),
         telefone = COALESCE(EXCLUDED.telefone, vendas.telefone),
         evento = EXCLUDED.evento,
         produto = EXCLUDED.produto,
         payload = EXCLUDED.payload,
         atualizado_em = now()`,
      [
        pedido.pedido,
        pedido.credito ? null : pedido.codigo || null,
        pedido.email,
        pedido.nome,
        pedido.telefone,
        pedido.produto,
        pedido.valor,
        pedido.credito ? 0 : pedido.comissao,
        pedido.moeda,
        pedido.status,
        `perfectpay:${pedido.status}`,
        pedido.funil,
        pedido.idioma,
        pedido.url,
        JSON.stringify(payload),
      ],
    );

    if (!pedido.credito && pedido.status === "approved" && pedido.email) {
      void compraNoCapi({
        email: pedido.email,
        phone: pedido.telefone,
        nome: pedido.nome,
        valor: pedido.valor,
        moeda: pedido.moeda,
        produto: pedido.produto,
        pedido: pedido.pedido,
        fbc: pedido.fbc,
        fbp: pedido.fbp,
        funil: pedido.funil,
        idioma: pedido.idioma,
        url: pedido.url,
        afiliado: Boolean(pedido.codigo),
        codigo: pedido.codigo,
      }).catch((erro) => console.error("[perfectpay] capi", erro instanceof Error ? erro.message : erro));
    }

    if (pedido.credito) {
      return NextResponse.json({ ok: true, received: true, credit: true, status: pedido.status });
    }
    return NextResponse.json({ ok: true, received: true, status: pedido.status });
  } catch (erro) {
    console.error("[perfectpay]", erro instanceof Error ? erro.message : erro);
    return NextResponse.json({ ok: false, received: false, error: "banco" }, { status: 503 });
  }
}
