import { NextResponse } from "next/server";
import { resolverCheckoutsDaPagina } from "@/lib/checkout-oferta";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

/**
 * Protocolo de integração (público): a página pede TODOS os checkouts dela.
 * GET /api/checkout/pagina?funil=&idioma=&pagina=&aff=
 *
 * O front do Insta, por exemplo, tem dois botões: a página busca `cta.html` e
 * recebe os dois links. O upsell busca `upsell/up1` e recebe o dele.
 * Página só com slot cadastrado sem link → 409 `checkout_vazio`.
 * Página mista continua 200; o item vazio sai `ok: false` sem URL.
 */
export async function GET(req: Request) {
  await garantirSchema().catch(() => {});
  const u = new URL(req.url);
  const oferta = await resolverCheckoutsDaPagina({
    funil: String(u.searchParams.get("funil") || ""),
    idioma: String(u.searchParams.get("idioma") || u.searchParams.get("lang") || "en"),
    pagina: String(u.searchParams.get("pagina") || ""),
    aff: String(u.searchParams.get("aff") || u.searchParams.get("ref") || ""),
    upsell: u.searchParams.get("upsell") === "1",
    query: u.searchParams,
  });
  const { status, checkouts, ...resto } = oferta;
  const res = NextResponse.json(
    {
      ...resto,
      checkouts: checkouts.map(({ status: _s, ...c }) => c),
    },
    { status },
  );
  res.headers.set("Cache-Control", "no-store");
  return res;
}
