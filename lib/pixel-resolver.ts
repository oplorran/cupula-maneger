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
export async function pixelDoHost(hostBruto: string): Promise<Pixel | null> {
  const host = normalizarHost(hostBruto);
  if (!host) return null;
  await garantirSchema();

  const af = await sql<{ pixel_id: string | null; pixel_token: string | null }>(
    `SELECT pixel_id, pixel_token FROM afiliado_dominios WHERE lower(host) = $1 AND status = 'ativo' LIMIT 1`,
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
 * o mais antigo ganha — e melhor creditar um dominio dele do que o produtor.
 */
export async function hostDoCodigo(codigo: string): Promise<string> {
  const c = String(codigo || "").trim().toUpperCase();
  if (!c) return "";
  await garantirSchema();
  const rows = await sql<{ host: string }>(
    `SELECT d.host
       FROM afiliado_codigos c
       JOIN afiliado_dominios d ON d.afiliado_id = c.afiliado_id AND d.funil = c.funil
      WHERE upper(c.codigo) = $1 AND d.pixel_id IS NOT NULL
      ORDER BY d.id
      LIMIT 1`,
    [c],
  );
  return rows[0]?.host ? normalizarHost(rows[0].host) : "";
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
