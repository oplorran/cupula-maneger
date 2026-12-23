import { NextResponse } from "next/server";
import { resolverCheckout } from "@/lib/checkout-oferta";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

/**
 * Protocolo de integração (público): o funil pede UM checkout.
 * GET /api/checkout/gateway?funil=&idioma=&slot=&pagina=&aff=
 *  - `slot` é a chave do botão (basic, completo, up1).
 *  - `pagina` confere se aquele checkout entra nesta página.
 *  - Sem `slot` e com `pagina` de um único checkout, devolve esse.
 *
 * O funil NÃO decide o que pode vender; ele só pergunta. Quem decide é aqui:
 *  - funil inexistente/inativo → 404 `funil_indisponivel`;
 *  - idioma fora dos publicados pelo funil → 404 `idioma_indisponivel`;
 *  - afiliado sem liberação para o funil → 403 `funil_nao_liberado`;
 *  - afiliado sem código próprio no slot → 409 `codigo_do_slot`;
 *  - slot cadastrado sem link → 409 `checkout_vazio`.
 */
export async function GET(req: Request) {
  await garantirSchema().catch(() => {});
  const u = new URL(req.url);
  const oferta = await resolverCheckout({
    funil: String(u.searchParams.get("funil") || ""),
    idioma: String(u.searchParams.get("idioma") || "en"),
    slot: u.searchParams.get("slot") || u.searchParams.get("produto") || "",
    pagina: u.searchParams.get("pagina") || "",
    aff: String(u.searchParams.get("aff") || u.searchParams.get("ref") || ""),
    upsell: u.searchParams.get("upsell") === "1",
    query: u.searchParams,
  });
  const { status, ...corpo } = oferta;
  const res = NextResponse.json(corpo, { status });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
