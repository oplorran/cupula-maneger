import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Autenticação e verificação do webhook Perfect Pay.
 *
 * Duas camadas, nesta ordem de força:
 *  1. Token por header (`Authorization: Bearer` ou `x-webhook-token`). O campo
 *     `token` do corpo continua aceito como fallback porque o painel da
 *     PerfectPay permite configurar o valor do corpo, e quebrar isso
 *     derrubaria a integração de quem já está no ar.
 *  2. HMAC-SHA256 do corpo cru em `x-perfectpay-signature`, com janela de
 *     timestamp e recusa de reentrega recente.
 *
 * A assinatura só é exigida quando `PERFECTPAY_WEBHOOK_SECRET` existe: o painel
 * da PerfectPay nem sempre oferece assinatura, e tornar obrigatório um header
 * que a origem não manda derrubaria todas as vendas.
 */

/** Janela aceita, em segundos, entre o timestamp assinado e agora. */
export const JANELA_ASSINATURA = 300;

export type VereditoToken = { ok: true } | { ok: false; status: number; erro: string };
export type VereditoAssinatura = { ok: true; assinatura: string | null } | { ok: false; status: number; erro: string };

/** Comparação em tempo constante; `!==` sai no primeiro byte diferente. */
export function iguais(recebido: string, esperado: string): boolean {
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function segredoDoAmbiente() {
  return (process.env.PERFECTPAY_WEBHOOK_SECRET || "").trim();
}

/** Aceita `sha256=<hex>` e `<hex>`; normaliza para minúsculo. */
function normalizarAssinatura(bruta: string) {
  return bruta.trim().toLowerCase().replace(/^sha256=/, "");
}

/**
 * Timestamp em segundos ou milissegundos. A origem não é consistente, então
 * qualquer valor absurdo em segundos (que passaria de 1e12) é tratado como ms.
 */
function normalizarTimestamp(bruto: unknown): number | null {
  if (bruto == null || bruto === "") return null;
  const n = Number(bruto);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n > 1e12 ? Math.round(n / 1000) : Math.round(n);
}

function tokenDoSobre(req: Request, payload: Record<string, unknown>) {
  const auth = req.headers.get("authorization") || "";
  const doBearer = /^bearer\s+/i.test(auth) ? auth.replace(/^bearer\s+/i, "").trim() : "";
  if (doBearer) return doBearer;
  const doHeader = (req.headers.get("x-webhook-token") || "").trim();
  if (doHeader) return doHeader;
  return String(payload.token || payload.api_token || "").trim();
}

/**
 * Passo 1: token por header.
 *
 * Fail-closed: sem token configurado o webhook vira porta aberta e qualquer
 * POST grava venda aprovada com valor arbitrário e dispara Purchase.
 *
 * Vem antes da validação de payload para um corpo lixo com token errado não
 * gastar consulta de assinatura — mas a validação vem antes do HMAC, porque
 * corpo inválido é 400 (erro do chamador) e não 401.
 */
export function autenticarToken(req: Request, payload: Record<string, unknown>): VereditoToken {
  const esperado = (process.env.PERFECTPAY_WEBHOOK_TOKEN || "").trim();
  if (!esperado) return { ok: false, status: 503, erro: "webhook_token_nao_configurado" };

  if (!iguais(tokenDoSobre(req, payload), esperado)) {
    return { ok: false, status: 403, erro: "invalid_token" };
  }
  return { ok: true };
}

/**
 * Passo 2: assinatura HMAC do corpo cru.
 *
 * Devolve a assinatura aceita (chave do registro de reentrega) ou a recusa.
 *
 * O HMAC é OPCIONAL: a PerfectPay não assina o corpo, então exigir o header
 * recusaria toda entrega real dela. Mas, quando a assinatura VEM, ela é
 * conferida de verdade — header presente e errado continua sendo 401, e não
 * passa como se fosse ausência. Sem assinatura a coluna fica nula e o índice
 * parcial de reentrega não vale (dedup cai no `order_code`).
 */
export function verificarAssinatura(req: Request, raw: string, payload: Record<string, unknown>): VereditoAssinatura {
  const segredo = segredoDoAmbiente();
  if (!segredo) return { ok: true, assinatura: null };

  const assinatura = normalizarAssinatura(req.headers.get("x-perfectpay-signature") || "");
  if (!assinatura) return { ok: true, assinatura: null };

  const timestamp = normalizarTimestamp(
    req.headers.get("x-perfectpay-timestamp") || payload.timestamp || payload.created_at,
  );
  // Sem timestamp não existe janela, e sem janela a assinatura aceita corpo
  // antigo para sempre (uma captura vale como venda futura).
  if (!timestamp) return { ok: false, status: 400, erro: "timestamp_ausente" };

  const agora = Math.round(Date.now() / 1000);
  if (Math.abs(agora - timestamp) > JANELA_ASSINATURA) {
    return { ok: false, status: 401, erro: "assinatura_expirada" };
  }

  const nosso = createHmac("sha256", segredo).update(raw).digest("hex");
  if (!iguais(assinatura, nosso)) return { ok: false, status: 401, erro: "assinatura_invalida" };

  return { ok: true, assinatura };
}

function mascarar(valor: string) {
  return valor.length <= 8 ? "***" : `${valor.slice(0, 4)}***${valor.slice(-4)}`;
}

/**
 * Tira o token do corpo gravado em `webhook_logs`.
 *
 * A tabela é lida no painel e exportada em auditoria; com o token em claro o
 * segredo do webhook vai junto para qualquer lugar que veja o log.
 */
export function mascararRaw(raw: string, payload: Record<string, unknown>) {
  let saida = raw;
  for (const campo of ["token", "api_token"]) {
    const valor = payload[campo];
    if (typeof valor === "string" && valor) saida = saida.split(valor).join(mascarar(valor));
  }
  return saida;
}

export type Validacao = { ok: true } | { ok: false; erro: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Payload mínimo antes de qualquer escrita.
 *
 * Sem isto, `lerPedidoPerfect` inventava `PP_<timestamp>` e status `unknown`
 * para corpo vazio, então todo POST malformado virava uma venda fantasma. A
 * PerfectPay recebe 400 e reentrega, em vez de o erro passar em silêncio.
 */
export function validarPayload(payload: Record<string, unknown>): Validacao {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { ok: false, erro: "payload_invalido" };
  }
  const pedido = String(payload.code || payload.transaction_code || "").trim();
  if (!pedido) return { ok: false, erro: "pedido_ausente" };

  const status = String(payload.sale_status_enum ?? payload.saleStatusEnum ?? "").trim();
  if (!status) return { ok: false, erro: "status_ausente" };

  const cliente = (payload.customer || {}) as Record<string, unknown>;
  const email = String(cliente.email || "").trim();
  if (!EMAIL.test(email)) return { ok: false, erro: "email_ausente" };

  return { ok: true };
}

/** IP do cliente vindo do corpo, inclusive IPv4 (o header só traz IPv6 no proxy). */
export function ipDoCorpo(payload: Record<string, unknown>) {
  const cliente = (payload.customer || {}) as Record<string, unknown>;
  const bruto = payload.client_ip ?? cliente.ip ?? cliente.client_ip;
  const ip = String(bruto || "").trim();
  return ip || null;
}
