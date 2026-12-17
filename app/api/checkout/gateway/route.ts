import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { linkDoCheckout } from "@/lib/checkout-mapa";
import { codigoParaSlot, ehUpsell, normalizarSlot } from "@/lib/afiliado-codigos";
import { aplicarCodigo, plataformaDoLink } from "@/lib/plataforma";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

/**
 * Protocolo de integração (público): o funil pede o checkout da página.
 * GET /api/checkout/gateway?funil=&idioma=&slot=&aff=
 * Resposta: { ok, funil, idioma, slot, url, plataforma, aff_aplicado, checkout }
 *  - `url` já traz o código do afiliado no parâmetro certo da plataforma.
 *  - Se não houver afiliado/código, devolve o link puro do banco.
 */
export async function GET(req: Request) {
  await garantirSchema().catch(() => {});
  const u = new URL(req.url);
  const funil = String(u.searchParams.get("funil") || "").trim().toLowerCase();
  const idioma = String(u.searchParams.get("idioma") || "en").trim().toLowerCase() || "en";
  const slot = normalizarSlot(u.searchParams.get("slot") || u.searchParams.get("produto") || "front");
  const aff = String(u.searchParams.get("aff") || u.searchParams.get("ref") || "").trim();
  const upsell = u.searchParams.get("upsell") === "1";

  if (!funil) {
    return NextResponse.json({ ok: false, motivo: "funil" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  let linha = await linkDoCheckout(funil, idioma, slot);
  if (!linha) linha = await linkDoCheckout(funil, "en", slot);
  if (!linha) {
    return NextResponse.json(
      { ok: false, motivo: "checkout_nao_encontrado", funil, idioma, slot },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  let codigo = "";
  let origemCodigo = "nenhum";
  if (aff) {
    // O afiliado pode ser identificado por QUALQUER código dele (front, upsell,
    // PerfectPay ou Paggins): o link do funil carrega o código do produto dele,
    // e o painel e o anúncio espalham o do front. Procurar só na coluna do
    // cadastro deixava o resto sem atribuição — a venda caía como tráfego do
    // produtor, sem erro visível.
    const alvo = aff.toUpperCase();
    const rows = await sql<{ id: number }>(
      `SELECT a.id FROM afiliados a
        WHERE a.ativo = true
          AND (a.codigo = $1 OR a.codigo_perfectpay = $1
               OR EXISTS (SELECT 1 FROM afiliado_codigos ac
                           WHERE ac.afiliado_id = a.id AND ac.codigo = $1))
        LIMIT 1`,
      [alvo],
    );
    if (rows[0]) {
      // O código sai do SLOT pedido, não do cadastro: a PerfectPay emite um
      // código por produto e só credita o daquele produto. Sem código próprio
      // no slot, cai no coringa do funil/idioma e, por último, no cadastro.
      const plat = plataformaDoLink(linha.link);
      if (plat) {
        const achado = await codigoParaSlot({
          afiliadoId: Number(rows[0].id),
          funil,
          idioma: linha.idioma,
          slot,
          plataforma: plat,
        });
        codigo = achado.codigo;
        origemCodigo = achado.origem;
      }
    }
  }

  const url = codigo ? aplicarCodigo(linha.link, codigo, upsell || ehUpsell(slot)) : linha.link;
  const res = NextResponse.json({
    ok: true,
    funil,
    idioma,
    slot,
    url,
    plataforma: linha.plataforma,
    parametro: linha.parametro,
    aff_aplicado: Boolean(codigo),
    // `origem_codigo` diz de onde o código saiu. 'coringa'/'cadastro' em slot
    // de upsell é aviso: está vendendo com o código do front, que a PerfectPay
    // pode não creditar naquele produto.
    origem_codigo: origemCodigo,
    checkout: { funil: linha.funil, idioma: linha.idioma, produto: linha.produto, link: linha.link },
  });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
