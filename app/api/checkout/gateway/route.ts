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
 *  - Sem `aff` devolve o link puro do banco (tráfego do produtor).
 *
 * O funil NÃO decide o que pode vender; ele só pergunta. Quem decide é aqui:
 *  - funil inexistente/inativo → 404 `funil_indisponivel`;
 *  - idioma fora dos publicados pelo funil → 404 `idioma_indisponivel`;
 *  - afiliado sem liberação para o funil → 403 `funil_nao_liberado`;
 *  - afiliado sem código próprio no slot → 409 `codigo_do_slot`.
 * Bloquear em vez de cair no coringa calado é o combinado: upsell servido com
 * código de front vende e não credita, e isso não pode passar sem dono saber.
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

  // O funil precisa existir e estar ligado. É o "desligar o produto".
  const f = await sql<{ id: string; ativo: boolean; idiomas: string | null }>(
    `SELECT id, ativo, idiomas FROM funis WHERE id = $1 LIMIT 1`,
    [funil],
  );
  if (!f[0] || !f[0].ativo) {
    return NextResponse.json(
      { ok: false, motivo: "funil_indisponivel", funil },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  // Idioma: só os que o funil publicou. Cair para 'en' num idioma que o site
  // nem tem entregava checkout de outra página.
  const publicados = String(f[0].idiomas || "en")
    .split(",")
    .map((i) => i.trim().toLowerCase())
    .filter(Boolean);
  const idiomaFinal = publicados.includes(idioma) ? idioma : "";
  if (!idiomaFinal) {
    return NextResponse.json(
      { ok: false, motivo: "idioma_indisponivel", funil, idioma, idiomas: publicados },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  // Afiliado: identificado por QUALQUER código dele (front, upsell, PerfectPay,
  // Paggins). O link do funil carrega o do produto dele e o anúncio espalha o do
  // front; procurar só na coluna do cadastro deixava o resto sem atribuição.
  let afiliadoId = 0;
  if (aff) {
    const alvo = aff.toUpperCase();
    const dono = await sql<{ id: number }>(
      `SELECT a.id FROM afiliados a
        WHERE a.ativo = true
          AND (a.codigo = $1 OR a.codigo_perfectpay = $1
               OR EXISTS (SELECT 1 FROM afiliado_codigos ac
                           WHERE ac.afiliado_id = a.id AND ac.codigo = $1))
        LIMIT 1`,
      [alvo],
    );
    if (!dono[0]) {
      return NextResponse.json(
        { ok: false, motivo: "afiliado_desconhecido", funil, aff },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }
    afiliadoId = Number(dono[0].id);

    // Autorização: o funil é produto dele, não de todo mundo.
    const liberado = await sql<{ id: number }>(
      `SELECT id FROM afiliado_funis
        WHERE afiliado_id = $1 AND funil = $2 AND liberado = true LIMIT 1`,
      [afiliadoId, funil],
    );
    if (!liberado[0]) {
      return NextResponse.json(
        { ok: false, motivo: "funil_nao_liberado", funil, aff },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  const linha = await linkDoCheckout(funil, idiomaFinal, slot);
  if (!linha) {
    return NextResponse.json(
      { ok: false, motivo: "checkout_nao_encontrado", funil, idioma: idiomaFinal, slot },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  let codigo = "";
  let origem: "slot" | "coringa" | "cadastro" | "nenhum" = "nenhum";
  let plataforma = "";
  if (afiliadoId) {
    // O código sai do SLOT pedido: a PerfectPay emite um código por produto e
    // só credita o daquele produto.
    const plat = plataformaDoLink(linha.link);
    plataforma = plat;
    if (plat) {
      const achado = await codigoParaSlot({ afiliadoId, funil, idioma: linha.idioma, slot, plataforma: plat });
      codigo = achado.codigo;
      origem = achado.origem;
    }

    // A regra é por plataforma E por tipo de slot, porque "código" não significa
    // a mesma coisa nos dois casos:
    //  - Paggins usa um código para a conta inteira: coringa serve em qualquer
    //    slot, e trocá-lo por nada quebraria a venda.
    //  - PerfectPay emite um código por PRODUTO. Todo slot além de `front` é
    //    outro produto — inclusive `basico`/`completo`, que nem são upsell. Então
    //    só o código do slot credita; o do cadastro (legado) vale apenas no
    //    front, que é o produto dele.
    const aceita =
      origem === "slot" ||
      (plataforma === "paggins" && origem === "coringa") ||
      (slot === "front" && origem === "cadastro");
    if (!aceita) {
      return NextResponse.json(
        {
          ok: false,
          motivo: "codigo_do_slot",
          funil,
          idioma: idiomaFinal,
          slot,
          plataforma: linha.plataforma,
          parametro: linha.parametro,
          origem_codigo: origem,
          // Link puro: o funil pode usar como rede em vez de quebrar a página.
          url: linha.link,
        },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  const url = codigo ? aplicarCodigo(linha.link, codigo, upsell || ehUpsell(slot)) : linha.link;
  const res = NextResponse.json({
    ok: true,
    funil,
    idioma: idiomaFinal,
    slot,
    url,
    plataforma: linha.plataforma,
    parametro: linha.parametro,
    aff_aplicado: Boolean(codigo),
    origem_codigo: origem,
    checkout: { funil: linha.funil, idioma: linha.idioma, produto: linha.produto, link: linha.link },
  });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
