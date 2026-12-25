/**
 * Contrato do webhook Perfect Pay / Centerpag.
 *
 * Campos lidos do payload (mesmo contrato do sistema anterior):
 *  - code/transaction_code: id do pedido
 *  - sale_status_enum: status (numérico, ou o rótulo textual que a Perfect Pay
 *    também manda); sale_status_detail refina refund/chargeback
 *  - customer: { email, full_name, phone_area_code, phone_number }
 *  - product: { name, code, external_reference }
 *  - sale_amount/amount, commission[affiliate].commission_amount/affiliation_code
 *  - metadata: { src, ref, utm_source, utm_campaign, utm_content, lang, url,
 *    _fbc, fbc, fbclid, _fbp, fbp }
 *  - token: token de validacao configurado em PERFECTPAY_WEBHOOK_TOKEN
 */

/** O `fbc` só vale na forma `fb.<subdominio>.<timestamp>.<fbclid>` (RN016). */
function normalizarFbc(bruto: string): string | null {
  const v = bruto.trim();
  if (!v) return null;
  // Aceita o `fbclid` cru, que é como ele aparece quando o funil só guarda o id.
  if (!v.startsWith("fb.")) return /^[A-Za-z0-9_-]{10,}$/.test(v) ? `fb.1.${Date.now()}.${v}` : null;
  const partes = v.split(".");
  if (partes.length < 4) return null;
  const clid = partes.slice(3).join(".");
  if (!/^[A-Za-z0-9_-]{6,}$/.test(clid)) return null;
  const sub = /^[0-9]+$/.test(partes[1] || "") ? partes[1] : "1";
  const quando = /^[0-9]+$/.test(partes[2] || "") ? partes[2] : String(Date.now());
  return `fb.${sub}.${quando}.${clid}`;
}

function normalizarFbp(bruto: string): string | null {
  const v = bruto.trim();
  if (!v) return null;
  return /^fb\.\d+\.\d+\.[A-Za-z0-9_-]+$/.test(v) ? v : null;
}

function isoMoeda(bruto: unknown): string {
  const m = String(bruto || "").trim().toUpperCase();
  return /^[A-Z]{3}$/.test(m) ? m : "";
}

/** Moeda do payload Perfect Pay. Sem campo reconhecível, mantém BRL. */
export function moedaDoPedido(body: Record<string, unknown>): string {
  const paga = isoMoeda(body.currency_paid);
  if (paga) return paga;
  const chave = isoMoeda(body.currency_enum_key);
  if (chave) return chave;
  const direta = isoMoeda(body.currency || body.moeda);
  if (direta) return direta;
  const enumerada = Number(body.currency_enum);
  if (enumerada === 1) return "BRL";
  if (enumerada === 2) return "USD";
  if (enumerada === 3) return "EUR";
  return "BRL";
}

/** Com `currency_paid`, o valor correspondente é `sale_amount_paid`. */
export function valorDoPedido(body: Record<string, unknown>): number {
  if (isoMoeda(body.currency_paid) && body.sale_amount_paid != null && body.sale_amount_paid !== "") {
    return num(body.sale_amount_paid);
  }
  return num(body.sale_amount ?? body.amount);
}

export type PedidoPerfect = {
  pedido: string;
  status: string;
  email: string | null;
  nome: string | null;
  telefone: string | null;
  produto: string;
  /** Código do produto na PerfectPay (product.code do payload, ex.: PPPBFSK2). */
  productCode: string | null;
  valor: number;
  comissao: number;
  moeda: string;
  codigo: string | null;
  credito: boolean;
  fbc: string | null;
  fbp: string | null;
  /**
   * `metadata.sck` = `visitor_id` do lead (RN030/RN038). É a âncora que
   * identifica o domínio exato da venda quando o afiliado tem vários.
   */
  sck: string | null;
  funil: string;
  idioma: string;
  url: string | null;
  teste: boolean;
};

const STATUS: Record<string, string> = {
  "0": "unknown",
  "1": "pending",
  "2": "approved",
  "3": "pending",
  "4": "pending",
  "5": "cancelled",
  "6": "cancelled",
  "7": "refunded",
  "8": "approved",
  "9": "chargeback",
  "10": "approved",
  "11": "cancelled",
  "12": "abandoned",
  "13": "cancelled",
  "16": "pending",
};

/**
 * O vocabulário textual da própria Perfect Pay.
 *
 * `sale_status_enum` chega numérico no formato documentado, mas o webhook real
 * também manda o rótulo ("approved") em parte das entregas — medido em 5 dos 65
 * logs de 18/12. Sem este mapa o rótulo caía em `unknown`, a venda não gerava
 * Purchase (que exige `approved`) e entrava no faturamento valendo zero.
 *
 * `rejected` vira `cancelled` de propósito: o vocabulário gravado é
 * `unknown|pending|approved|cancelled|refunded|chargeback|abandoned`, e é
 * comparado literalmente no painel, no dashboard e em `afiliado-desempenho`.
 * Gravar `rejected` cru faria a venda sumir da receita sem erro nenhum.
 */
const STATUS_TEXTO: Record<string, string> = {
  none: "unknown",
  pending: "pending",
  in_process: "pending",
  in_mediation: "pending",
  in_review: "pending",
  approved: "approved",
  authorized: "approved",
  completed: "approved",
  rejected: "cancelled",
  cancelled: "cancelled",
  expired: "cancelled",
  checkout_error: "cancelled",
  refunded: "refunded",
  charged_back: "chargeback",
  chargeback: "chargeback",
  precheckout: "abandoned",
  abandoned: "abandoned",
};

/** Status a partir do enum, numérico ou textual. Fora de tudo: `unknown`. */
function statusDe(valor: string, detalhe: string) {
  const bruto = valor.trim().toLowerCase();
  // `unknown` gravando (e não 400) é decisão de produto: enum novo da Perfect
  // Pay não pode fazer a venda nunca nascer. `unknown` não rebaixa `approved`.
  let status = STATUS[bruto] || STATUS_TEXTO[bruto] || "unknown";
  const detail = detalhe.toLowerCase();
  if (detail.includes("chargeback") || detail.includes("charged_back")) status = "chargeback";
  else if (detail.includes("refund") || detail.includes("devolvid")) status = "refunded";
  return status;
}

function num(v: unknown) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function ehCredito(produto: string, external?: string | null, code?: string | null) {
  const t = `${produto} ${external || ""} ${code || ""}`.toLowerCase();
  if (/^app:/i.test(String(external || ""))) return true;
  // `credits` no plural é o que o produto real usa ("Credits - 2700"); só
  // `credito|recarga` deixava a recarga disparar Purchase e comissão.
  return /credito|cr[eé]dito|credits?|top.?up|recarga/.test(t);
}

export function lerPedidoPerfect(body: Record<string, unknown>): PedidoPerfect {
  const customer = (body.customer || {}) as Record<string, unknown>;
  const product = (body.product || {}) as Record<string, unknown>;
  const metadata = (body.metadata || {}) as Record<string, unknown>;
  const commissions = Array.isArray(body.commission) ? (body.commission as Record<string, unknown>[]) : [];

  const afiliada =
    commissions.find((c) => {
      const tipo = String(c.affiliation_type_enum ?? c.affiliation_type_enum_key ?? "");
      return tipo === "5" || tipo.toLowerCase() === "affiliate";
    }) || commissions.find((c) => /^PPA/i.test(String(c.affiliation_code || "")));

  const codigoMeta = String(metadata.src || metadata.utm_source || "").trim().toUpperCase() || null;
  const codigoAfil = afiliada ? String(afiliada.affiliation_code || "").trim().toUpperCase() : null;
  // `ref` é o código no `metadata` real; `src` é o legado e fica por baixo. A
  // comissão (afiliada do próprio payload) vence os dois.
  const codigoRef = String(metadata.ref || "").trim().toUpperCase() || null;
  const codigo =
    (codigoAfil && /^PPA/i.test(codigoAfil) ? codigoAfil : null) ||
    (codigoRef && /^PPA/i.test(codigoRef) ? codigoRef : null) ||
    (codigoMeta && /^PPA/i.test(codigoMeta) ? codigoMeta : null) ||
    codigoAfil ||
    null;

  const produtoNome = String(product.name || body.product_name || "PerfectPay");
  const external = product.external_reference ? String(product.external_reference) : null;
  const productCode = product.code ? String(product.code) : null;
  const area = String(customer.phone_area_code || "");
  const phone = String(customer.phone_number || "");
  const telefone = area && phone ? `+${area}${phone}` : phone || null;

  const pedidoId = body.code || body.transaction_code || (body.pedido as string) || `PP_${Date.now()}`;
  const statusEnum = String(body.sale_status_enum ?? body.saleStatusEnum ?? "0");
  const detalhe = String(body.sale_status_detail || "");

  return {
    pedido: String(pedidoId),
    status: statusDe(statusEnum, detalhe),
    email: customer.email ? String(customer.email).trim().toLowerCase() : null,
    nome: customer.full_name ? String(customer.full_name) : null,
    telefone,
    produto: produtoNome,
    productCode: productCode || null,
    valor: valorDoPedido(body),
    comissao: num(afiliada?.commission_amount),
    moeda: moedaDoPedido(body),
    codigo,
    credito: ehCredito(produtoNome, external, productCode),
    fbc: normalizarFbc(String(metadata._fbc || metadata.fbc || metadata.fbclid || "")) || null,
    fbp: normalizarFbp(String(metadata._fbp || metadata.fbp || "")) || null,
    // `sck` carrega o visitor_id; `vid` é o mesmo valor em parte dos funis.
    sck: String(metadata.sck || metadata.vid || "").trim().slice(0, 128) || null,
    funil: String(metadata.utm_campaign || metadata.src || "perfectpay"),
    idioma: String(metadata.utm_content || metadata.lang || ""),
    url: metadata.url ? String(metadata.url) : null,
    teste: Boolean(body.test || body.is_test),
  };
}
