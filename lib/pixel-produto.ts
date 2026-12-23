import { afiliadoPodeFunil } from "./afiliado-funis";
import { cifrar, decifrar } from "./cripto";
import { sql } from "./db";
import { garantirSchema } from "./schema";

/**
 * Pixel do afiliado por produto (funil + idioma).
 *
 * O card do painel é o funil naquele idioma. Um pixel/token vale para todos os
 * `product_code` daquele recorte: o webhook da Perfect Pay identifica o produto
 * pelo PPPB, não pela URL. Sem `product_code` no slot, o pixel não é gravado.
 */

export type PixelProdutoSalvo = {
  productCode: string;
  pixelId: string;
  tokenSalvo: boolean;
};

const PIXEL_RE = /^\d{10,20}$/;

function canonIdioma(idioma: string): string {
  const i = String(idioma || "en").trim().toLowerCase() || "en";
  if (i === "pt-iso") return "pt";
  if (i === "es-iso") return "es";
  return i;
}

export function pixelIdValido(bruto: string): boolean {
  return PIXEL_RE.test(String(bruto || "").trim());
}

export async function productCodesDoFunilIdioma(funil: string, idioma: string): Promise<string[]> {
  await garantirSchema();
  const rows = await sql<{ product_code: string }>(
    `SELECT DISTINCT upper(trim(product_code)) AS product_code
       FROM checkout_links
      WHERE funil = $1 AND idioma = $2
        AND COALESCE(trim(product_code), '') <> ''
      ORDER BY 1`,
    [String(funil || "").trim().toLowerCase(), canonIdioma(idioma)],
  );
  return rows.map((r) => String(r.product_code || "").trim().toUpperCase()).filter(Boolean);
}

export async function pixelsDoAfiliado(afiliadoId: number): Promise<PixelProdutoSalvo[]> {
  await garantirSchema();
  const rows = await sql<{ product_code: string; pixel_id: string; pixel_token: string }>(
    `SELECT product_code, pixel_id, pixel_token
       FROM pixel_produto
      WHERE afiliado_id = $1`,
    [Number(afiliadoId) || 0],
  );
  return rows.map((r) => ({
    productCode: String(r.product_code || "").trim().toUpperCase(),
    pixelId: String(r.pixel_id || "").trim(),
    tokenSalvo: Boolean(decifrar(String(r.pixel_token || ""))),
  }));
}

export async function pixelDoCard(
  afiliadoId: number,
  funil: string,
  idioma: string,
): Promise<{ pixelId: string; tokenSalvo: boolean; productCodes: string[]; slotsSemCodigo: number }> {
  const productCodes = await productCodesDoFunilIdioma(funil, idioma);
  const slots = await sql<{ n: string }>(
    `SELECT COUNT(*)::text AS n FROM checkout_links
      WHERE funil = $1 AND idioma = $2 AND COALESCE(trim(product_code), '') = ''`,
    [String(funil || "").trim().toLowerCase(), canonIdioma(idioma)],
  );
  const salvos = await pixelsDoAfiliado(afiliadoId);
  const doCard = salvos.filter((p) => productCodes.includes(p.productCode));
  const pixelId = doCard.find((p) => p.pixelId)?.pixelId || "";
  const tokenSalvo = doCard.some((p) => p.tokenSalvo);
  return {
    pixelId,
    tokenSalvo,
    productCodes,
    slotsSemCodigo: Number(slots[0]?.n || 0),
  };
}

export async function salvarPixelDoCard(entrada: {
  afiliadoId: number;
  funil: string;
  idioma: string;
  pixelId: string;
  pixelToken: string;
  productName?: string;
}): Promise<{ ok: true; productCodes: string[] } | { ok: false; motivo: string }> {
  await garantirSchema();
  const afiliadoId = Number(entrada.afiliadoId) || 0;
  const funil = String(entrada.funil || "").trim().toLowerCase();
  const idioma = canonIdioma(entrada.idioma || "en");
  const pixelId = String(entrada.pixelId || "").trim();
  const tokenBruto = String(entrada.pixelToken || "").trim();

  if (!afiliadoId || !funil) return { ok: false, motivo: "funil" };
  if (!(await afiliadoPodeFunil(afiliadoId, funil))) return { ok: false, motivo: "funil_nao_liberado" };
  if (!pixelIdValido(pixelId)) return { ok: false, motivo: "pixel" };

  const productCodes = await productCodesDoFunilIdioma(funil, idioma);
  if (!productCodes.length) return { ok: false, motivo: "sem_product_code" };

  const atuais = await sql<{ product_code: string; pixel_token: string }>(
    `SELECT product_code, pixel_token FROM pixel_produto
      WHERE afiliado_id = $1 AND upper(product_code) = ANY($2::text[])`,
    [afiliadoId, productCodes],
  );
  const tokenPorCode = new Map(atuais.map((r) => [String(r.product_code || "").toUpperCase(), String(r.pixel_token || "")]));
  const algumTokenSalvo = [...tokenPorCode.values()].some((t) => Boolean(decifrar(t)));
  if (!tokenBruto && !algumTokenSalvo) return { ok: false, motivo: "token" };
  if (tokenBruto && tokenBruto.length < 20) return { ok: false, motivo: "token" };

  const nome = String(entrada.productName || `${funil}/${idioma}`).trim();
  for (const code of productCodes) {
    const tokenFinal = tokenBruto ? cifrar(tokenBruto) : tokenPorCode.get(code) || "";
    if (!tokenFinal) return { ok: false, motivo: "token" };
    await sql(
      `INSERT INTO pixel_produto (afiliado_id, product_code, product_name, pixel_id, pixel_token, atualizado_em)
       VALUES ($1,$2,$3,$4,$5, now())
       ON CONFLICT (afiliado_id, product_code) DO UPDATE SET
         product_name = EXCLUDED.product_name,
         pixel_id = EXCLUDED.pixel_id,
         pixel_token = EXCLUDED.pixel_token,
         atualizado_em = now()`,
      [afiliadoId, code, nome, pixelId, tokenFinal],
    );
  }
  return { ok: true, productCodes };
}

export async function pixelEsperadoDoAfiliado(
  afiliadoId: number,
  funil: string,
  idioma: string,
): Promise<string> {
  const card = await pixelDoCard(afiliadoId, funil, idioma);
  if (card.pixelId && card.tokenSalvo) return card.pixelId;
  return "";
}
