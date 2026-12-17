/**
 * Contrato do webhook Perfect Pay / Centerpag.
 *
 * Campos lidos do payload (mesmo contrato do sistema anterior):
 *  - code/transaction_code: id do pedido
 *  - sale_status_enum: status (mapa abaixo); sale_status_detail refina refund/chargeback
 *  - customer: { email, full_name, phone_area_code, phone_number }
 *  - product: { name, code, external_reference }
 *  - sale_amount/amount, commission[affiliate].commission_amount/affiliation_code
 *  - metadata: { src, utm_source, utm_campaign, utm_content, lang, fbc, fbp, url }
 *  - token: token de validacao configurado em PERFECTPAY_WEBHOOK_TOKEN
 */

export type PedidoPerfect = {
  pedido: string;
  status: string;
  email: string | null;
  nome: string | null;
  telefone: string | null;
  produto: string;
  valor: number;
  comissao: number;
  moeda: string;
  codigo: string | null;
  credito: boolean;
  fbc: string | null;
  fbp: string | null;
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

function num(v: unknown) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function ehCredito(produto: string, external?: string | null, code?: string | null) {
  const t = `${produto} ${external || ""} ${code || ""}`.toLowerCase();
  if (/^app:/i.test(String(external || ""))) return true;
  return /credito|cr[eé]dito|top.?up|recarga/.test(t);
}

export function lerPedidoPerfect(body: Record<string, unknown>): PedidoPerfect {
  const customer = (body.customer || {}) as Record<string, unknown>;
  const product = (body.product || {}) as Record<string, unknown>;
  const metadata = (body.metadata || {}) as Record<string, unknown>;
  const commissions = Array.isArray(body.commission) ? (body.commission as Record<string, unknown>[]) : [];

  const statusEnum = String(body.sale_status_enum ?? body.saleStatusEnum ?? "0");
  let status = STATUS[statusEnum] || "unknown";
  const detail = String(body.sale_status_detail || "").toLowerCase();
  if (detail.includes("chargeback") || detail.includes("charged_back")) status = "chargeback";
  else if (detail.includes("refund") || detail.includes("devolvid")) status = "refunded";

  const afiliada =
    commissions.find((c) => {
      const tipo = String(c.affiliation_type_enum ?? c.affiliation_type_enum_key ?? "");
      return tipo === "5" || tipo.toLowerCase() === "affiliate";
    }) || commissions.find((c) => /^PPA/i.test(String(c.affiliation_code || "")));

  const codigoMeta = String(metadata.src || metadata.utm_source || "").trim().toUpperCase() || null;
  const codigoAfil = afiliada ? String(afiliada.affiliation_code || "").trim().toUpperCase() : null;
  const codigo =
    (codigoAfil && /^PPA/i.test(codigoAfil) ? codigoAfil : null) ||
    (codigoMeta && /^PPA/i.test(codigoMeta) ? codigoMeta : null) ||
    codigoAfil ||
    null;

  const produtoNome = String(product.name || body.product_name || "PerfectPay");
  const external = product.external_reference ? String(product.external_reference) : null;
  const productCode = product.code ? String(product.code) : null;
  const area = String(customer.phone_area_code || "");
  const phone = String(customer.phone_number || "");
  const telefone = area && phone ? `+${area}${phone}` : phone || null;

  return {
    pedido: String(body.code || body.transaction_code || `PP_${Date.now()}`),
    status,
    email: customer.email ? String(customer.email).trim().toLowerCase() : null,
    nome: customer.full_name ? String(customer.full_name) : null,
    telefone,
    produto: produtoNome,
    valor: num(body.sale_amount ?? body.amount),
    comissao: num(afiliada?.commission_amount),
    moeda: "BRL",
    codigo,
    credito: ehCredito(produtoNome, external, productCode),
    fbc: metadata.fbc ? String(metadata.fbc) : null,
    fbp: metadata.fbp ? String(metadata.fbp) : null,
    funil: String(metadata.utm_campaign || metadata.src || "perfectpay"),
    idioma: String(metadata.utm_content || metadata.lang || ""),
    url: metadata.url ? String(metadata.url) : null,
    teste: Boolean(body.test || body.is_test),
  };
}
