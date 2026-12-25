import { decifrar } from "./cripto";
import { sql } from "./db";
import { garantirSchema } from "./schema";

/**
 * Resolução de Pixel e Token a partir do domínio (CS-009, CS-010, CS-011).
 *
 * Ordem:
 *  1. dominio de afiliado (afiliado_dominios): pixel + token cifrado do dono;
 *  2. dominio do sistema (dominios_sistema): pixel + token cifrado do produtor;
 *  3. pixel do produtor por funil/idioma (pixel_produtor): fallback global.
 *
 * Tokens nunca saem em claro para o cliente: a API publica devolve só o id.
 */

export type Pixel = { id: string; token: string; name: string };

export type DominioResolvido = {
  host: string;
  tipo: "afiliado" | "sistema";
  status: string;
  funil: string;
  pixelId: string;
  temToken: boolean;
  afiliadoId?: number;
};

function limparHost(h: string) {
  return String(h || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    .split(":")[0]
    .replace(/^www\./, "");
}

export function normalizarHost(h: string) {
  return limparHost(h);
}

export async function dominioDoHost(hostBruto: string): Promise<DominioResolvido | null> {
  const host = normalizarHost(hostBruto);
  if (!host) return null;
  await garantirSchema();

  const af = await sql<{
    id: number;
    afiliado_id: number;
    funil: string;
    status: string;
    pixel_id: string | null;
    pixel_token: string | null;
  }>(
    `SELECT id, afiliado_id, funil, status, pixel_id, pixel_token
       FROM afiliado_dominios WHERE lower(host) = $1 LIMIT 1`,
    [host],
  );
  if (af[0]) {
    return {
      host,
      tipo: "afiliado",
      status: af[0].status || "pendente",
      funil: af[0].funil || "",
      pixelId: af[0].pixel_id || "",
      temToken: Boolean(af[0].pixel_token),
      afiliadoId: af[0].afiliado_id,
    };
  }

  const sis = await sql<{
    funil: string | null;
    status: string;
    pixel_id: string | null;
    pixel_token: string | null;
  }>(
    `SELECT funil, status, pixel_id, pixel_token FROM dominios_sistema WHERE lower(host) = $1 LIMIT 1`,
    [host],
  );
  if (sis[0]) {
    return {
      host,
      tipo: "sistema",
      status: sis[0].status || "pendente",
      funil: sis[0].funil || "",
      pixelId: sis[0].pixel_id || "",
      temToken: Boolean(sis[0].pixel_token),
    };
  }
  return null;
}

/**
 * Pixel+token efetivos do host (ou null se o host não tiver configuração).
 *
 * Só domínio ATIVO resolve. Antes um domínio pendente (DNS ainda propagando) ou
 * bloqueado resolvia pixel: a venda saía com o pixel dele mesmo sem o domínio
 * servir o funil, e o Purchase ia para um pixel que nunca recebeu o topo.
 */
export async function pixelDoHost(
  hostBruto: string,
  opcoes?: { statusNoVinculo?: string | null },
): Promise<Pixel | null> {
  const host = normalizarHost(hostBruto);
  if (!host) return null;
  await garantirSchema();

  // RN033: venda resolvida por `sck` usa o status do momento da VISITA. Um
  // domínio que estava ativo quando o lead navegou continua sendo o dono do
  // pixel mesmo que tenha virado pendente/bloqueado antes do webhook — o topo
  // de campanha chegou nele. Sem snapshot (rota /api/pixel e fallbacks), vale
  // o status atual, como antes.
  const doVinculoAtivo = String(opcoes?.statusNoVinculo || "").toLowerCase() === "ativo";
  const af = await sql<{ pixel_id: string | null; pixel_token: string | null }>(
    doVinculoAtivo
      ? `SELECT pixel_id, pixel_token FROM afiliado_dominios WHERE lower(host) = $1 LIMIT 1`
      : `SELECT pixel_id, pixel_token FROM afiliado_dominios WHERE lower(host) = $1 AND status = 'ativo' LIMIT 1`,
    [host],
  );
  if (af[0]) {
    const id = String(af[0].pixel_id || "").trim();
    const token = decifrar(String(af[0].pixel_token || ""));
    if (id && token) return { id, token, name: `Afiliado ${host}` };
    return null;
  }

  const sis = await sql<{ pixel_id: string | null; pixel_token: string | null }>(
    `SELECT pixel_id, pixel_token FROM dominios_sistema WHERE lower(host) = $1 AND status = 'ativo' LIMIT 1`,
    [host],
  );
  if (sis[0]) {
    const id = String(sis[0].pixel_id || "").trim();
    const token = decifrar(String(sis[0].pixel_token || ""));
    if (id && token) return { id, token, name: `Sistema ${host}` };
    return null;
  }
  return null;
}

/** Pixel do produtor para um funil/idioma (fallback global). */
export async function pixelDoProdutor(funil: string, idioma = "en"): Promise<Pixel | null> {
  const f = String(funil || "").trim().toLowerCase();
  const l = String(idioma || "en").trim().toLowerCase() || "en";
  if (!f) return null;
  await garantirSchema();
  const rows = await sql<{ pixel_id: string; pixel_token: string; nome: string | null }>(
    `SELECT pixel_id, pixel_token, nome FROM pixel_produtor
      WHERE funil = $1 AND (idioma = $2 OR idioma = 'en')
      ORDER BY CASE WHEN idioma = $2 THEN 0 ELSE 1 END
      LIMIT 1`,
    [f, l],
  );
  if (!rows[0]) return null;
  const token = decifrar(String(rows[0].pixel_token || ""));
  if (!rows[0].pixel_id || !token) return null;
  return { id: rows[0].pixel_id, token, name: rows[0].nome || `Produtor ${f}/${l}` };
}

/** Funil do host (para resolver o fallback do produtor). */
export async function funilDoHost(hostBruto: string): Promise<string> {
  const d = await dominioDoHost(hostBruto);
  return d?.funil || "";
}

/**
 * Dominio do afiliado dono de um codigo.
 *
 * O webhook da PerfectPay nem sempre traz a URL da venda. Sem ela o Purchase
 * caia no pixel do produtor, mesmo sendo venda de afiliado. Aqui o codigo
 * devolve o dominio dele para o pixel seguir o dominio, como deve.
 *
 * Codigo de front e de upsell do mesmo afiliado podem ter dominios diferentes;
 * vale o dominio do funil em que o codigo foi emitido. Quando ha mais de um,
 * o mais antigo ATIVO ganha (o `pixelDoHost` só resolve dominio ativo, então
 * escolher um pendente antes do ativo derrubava o Purchase no produtor). Sem
 * visita identificada por `sck`, o mais antigo é o fallback (RN037).
 */
export async function hostDoCodigo(codigo: string): Promise<string> {
  const c = String(codigo || "").trim().toUpperCase();
  if (!c) return "";
  await garantirSchema();
  const rows = await sql<{ host: string }>(
    `SELECT d.host
       FROM afiliado_codigos c
       JOIN afiliado_dominios d ON d.afiliado_id = c.afiliado_id AND d.funil = c.funil
      WHERE upper(c.codigo) = $1
      ORDER BY CASE WHEN d.status = 'ativo' THEN 0 ELSE 1 END, d.id
      LIMIT 1`,
    [c],
  );
  return rows[0]?.host ? normalizarHost(rows[0].host) : "";
}

/**
 * Pixel do afiliado por produto (RN039). Busca na tabela `pixel_produto`
 * pelo par (afiliado_id, product_code). É a fonte de maior prioridade para
 * o Purchase, porque o product.code chega em 95%+ dos webhooks enquanto
 * o domínio raramente é identificável.
 */
export async function pixelDoProduto(
  afiliadoId: number | null | undefined,
  productCode: string | null | undefined,
): Promise<Pixel | null> {
  if (!afiliadoId || !productCode) return null;
  const code = String(productCode).trim().toUpperCase();
  if (!code) return null;
  await garantirSchema();
  const rows = await sql<{ pixel_id: string; pixel_token: string; product_name: string | null }>(
    `SELECT pixel_id, pixel_token, product_name
       FROM pixel_produto
      WHERE afiliado_id = $1 AND upper(product_code) = $2
      LIMIT 1`,
    [afiliadoId, code],
  );
  if (!rows[0]) return null;
  const id = String(rows[0].pixel_id || "").trim();
  const token = decifrar(String(rows[0].pixel_token || ""));
  if (!id || !token) return null;
  return { id, token, name: `Produto ${rows[0].product_name || code}` };
}

/**
 * Afiliado dono de um código de plataforma. Necessário para resolver o par
 * (afiliado_id, product_code) a partir do código que vem no webhook.
 */
export async function afiliadoDoCodigo(codigoBruto: string | null | undefined): Promise<number | null> {
  const c = String(codigoBruto || "").trim().toUpperCase();
  if (!c) return null;
  await garantirSchema();
  const rows = await sql<{ afiliado_id: number }>(
    `SELECT afiliado_id FROM afiliado_codigo_dono
      WHERE plataforma = 'perfectpay' AND codigo = $1
      LIMIT 1`,
    [c],
  );
  return rows[0]?.afiliado_id ?? null;
}

/**
 * Pixel da página do funil.
 *
 * Ordem: produto (slot → product_code → pixel_produto do afiliado) >
 * domínio da visita > pixel do produtor do funil/idioma.
 *
 * O token nunca sai daqui para a API pública: quem chama `/api/pixel` usa só o id.
 */
export async function pixelDaPagina(entrada: {
  host?: string | null;
  funil?: string | null;
  idioma?: string | null;
  slot?: string | null;
  aff?: string | null;
  productCode?: string | null;
  pagina?: string | null;
}): Promise<{ pixel: Pixel | null; fonte: "produto" | "dominio" | "produtor" | null; productCode: string }> {
  await garantirSchema();
  const funil = String(entrada.funil || "").trim().toLowerCase();
  const idiomaBruto = String(entrada.idioma || "en").trim().toLowerCase() || "en";
  const idioma = idiomaBruto === "pt-iso" ? "pt" : idiomaBruto === "es-iso" ? "es" : idiomaBruto;
  const slot = String(entrada.slot || "").trim().toLowerCase();
  const pagina = String(entrada.pagina || "").trim().toLowerCase();
  let productCode = String(entrada.productCode || "").trim().toUpperCase();

  if (!productCode && funil && slot) {
    const rows = await sql<{ product_code: string | null }>(
      `SELECT product_code FROM checkout_links
        WHERE funil = $1 AND idioma = $2 AND produto = $3 LIMIT 1`,
      [funil, idioma, slot],
    );
    productCode = String(rows[0]?.product_code || "").trim().toUpperCase();
  }

  // Landing sem `data-slot` chega como slot "front". WhatsApp e Vireon usam
  // outro nome no checkout: sem este recuo o pixel do produto não resolve
  // na URL padrão do produtor.
  if (!productCode && funil) {
    const rows = await sql<{ product_code: string | null }>(
      `SELECT product_code FROM checkout_links
        WHERE funil = $1 AND idioma = $2
          AND COALESCE(trim(product_code), '') <> ''
          AND (
            ($3 <> '' AND lower(COALESCE(pagina, '')) = $3)
            OR ($4 <> '' AND produto = $4)
            OR (
              (
                $4 IN ('', 'front')
                OR NOT EXISTS (
                  SELECT 1 FROM checkout_links conhecido
                   WHERE conhecido.funil = $1
                     AND conhecido.idioma = $2
                     AND lower(conhecido.produto) = $4
                )
              )
              AND produto IN ('front','basic','basico','completo','complete','full','light','essential')
            )
          )
        ORDER BY
          CASE WHEN $4 <> '' AND produto = $4 THEN 0 ELSE 1 END,
          CASE produto
            WHEN 'front' THEN 0
            WHEN 'basic' THEN 1
            WHEN 'basico' THEN 2
            WHEN 'full' THEN 3
            WHEN 'essential' THEN 4
            WHEN 'complete' THEN 5
            WHEN 'completo' THEN 6
            WHEN 'light' THEN 7
            ELSE 9
          END
        LIMIT 1`,
      [funil, idioma, pagina, slot],
    );
    productCode = String(rows[0]?.product_code || "").trim().toUpperCase();
  }

  const aff = String(entrada.aff || "").trim();
  if (aff && productCode) {
    const { donoDoCodigo } = await import("./afiliado-identidade");
    const afiliadoId = await donoDoCodigo(aff).catch(() => null);
    const doProduto = await pixelDoProduto(afiliadoId, productCode).catch(() => null);
    if (doProduto) return { pixel: doProduto, fonte: "produto", productCode };
  }

  const host = normalizarHost(entrada.host || "");
  if (host) {
    const doHost = await pixelDoHost(host).catch(() => null);
    if (doHost) return { pixel: doHost, fonte: "dominio", productCode };
  }

  if (funil) {
    const produtor = await pixelDoProdutor(funil, idioma).catch(() => null);
    if (produtor) return { pixel: produtor, fonte: "produtor", productCode };
  }

  return { pixel: null, fonte: null, productCode };
}

/** Código de divulgação do dono do domínio ativo. Sem pixel no domínio, o CAPI ainda acha o produto. */
export async function codigoDoDonoDoHost(hostBruto: string): Promise<string> {
  const host = normalizarHost(hostBruto);
  if (!host) return "";
  await garantirSchema();
  const rows = await sql<{ codigo: string | null; codigo_perfectpay: string | null }>(
    `SELECT a.codigo, a.codigo_perfectpay
       FROM afiliado_dominios d
       JOIN afiliados a ON a.id = d.afiliado_id
      WHERE lower(d.host) = $1
        AND d.status = 'ativo'
        AND a.ativo = true
      LIMIT 1`,
    [host],
  );
  if (!rows[0]) return "";
  const { codigoDeDivulgacao } = await import("./afiliado-identidade");
  return codigoDeDivulgacao(rows[0]);
}

export async function hostEhAfiliado(hostBruto: string): Promise<boolean> {
  const host = normalizarHost(hostBruto);
  if (!host) return false;
  await garantirSchema();
  const r = await sql(`SELECT 1 FROM afiliado_dominios WHERE lower(host) = $1 LIMIT 1`, [host]);
  return r.length > 0;
}

export function hostDaUrl(url: string | null | undefined): string {
  try {
    return normalizarHost(new URL(String(url || "")).hostname);
  } catch {
    return "";
  }
}

export function hostDaRequisicao(req: Request): string {
  const h = req.headers;
  const bruto =
    (h.get("x-forwarded-host") || "").split(",")[0] ||
    h.get("host") ||
    "";
  return normalizarHost(bruto);
}
