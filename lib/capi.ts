import { createHash } from "crypto";
import { isIPv6 } from "net";
import { sql } from "./db";
import { garantirSchema } from "./schema";
import { decidirFontePixel } from "./pixel-regra";
import {
  hostDaRequisicao,
  hostDaUrl,
  hostEhAfiliado,
  hostDoCodigo,
  pixelDoHost,
  pixelDoProduto,
  pixelDoProdutor,
  pixelDaPagina,
  funilDoHost,
  afiliadoDoCodigo,
  codigoDoDonoDoHost,
  type Pixel,
} from "./pixel-resolver";
import { affDoEvento, slotDoEvento } from "./capi-afiliado";
import { enviarTikTok } from "./tiktok";

/**
 * Motor CAPI (Meta Conversions API, Graph v21.0).
 *
 * - CS-002: Purchase disparado pelo webhook da Perfect Pay.
 * - CS-003: todo evento enviado fica em `capi_event_logs`.
 * - Retry: falha de rede/5xx grava em `capi_retentativas` (até 5 tentativas,
 *   backoff 1, 5, 15, 60, 240 min) e /api/cron/capi-retentativas reprocessa.
 * - Dados pessoais são hasheados em SHA-256 (em, ph, fn, ln, ct, st, zp, country).
 */

const RUIDOSOS = new Set(["ScrollDepth", "TimeOnPage", "ExitIntent", "FormStart", "ButtonClick", "BackOffer"]);
const MAX_TENTATIVAS = 5;

type Opcoes = {
  language?: string;
  pixelIds?: string[] | null;
  accessToken?: string | null;
  testEventCode?: string | null;
  extraPixels?: Pixel[];
  /** Status do domínio no momento da visita (RN033): 'ativo' mantém o pixel. */
  statusNoVinculo?: string | null;
};

function apiVersion() {
  return process.env.FB_API_VERSION || "v21.0";
}

const PAIS: Record<string, string> = {
  brasil: "br", brazil: "br", "estados unidos": "us", "united states": "us", usa: "us",
  espanha: "es", espana: "es", spain: "es", mexico: "mx", argentina: "ar", chile: "cl",
  colombia: "co", peru: "pe", franca: "fr", france: "fr", portugal: "pt", italia: "it",
  italy: "it", alemanha: "de", germany: "de", "reino unido": "gb", "united kingdom": "gb", canada: "ca",
};
const DDI: Record<string, string> = {
  us: "1", ca: "1", br: "55", es: "34", mx: "52", ar: "54", cl: "56", co: "57", pe: "51",
  gb: "44", de: "49", fr: "33", it: "39", pt: "351",
};
const LOCAL: Record<string, number> = {
  us: 10, ca: 10, br: 11, es: 9, mx: 10, ar: 10, cl: 9, co: 10, pe: 9,
  gb: 10, de: 11, fr: 9, it: 10, pt: 9,
};

function semAcento(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}
function hash(dado?: string | null) {
  if (!dado) return null;
  const n = semAcento(String(dado)).toLowerCase().trim();
  if (!n) return null;
  return createHash("sha256").update(n).digest("hex");
}
function alfa(s?: string | null) {
  if (!s) return null;
  const n = semAcento(String(s)).toLowerCase().replace(/[^a-z]/g, "");
  return n || null;
}
function pais(s?: string | null) {
  if (!s) return null;
  const n = semAcento(String(s)).toLowerCase().trim();
  if (/^[a-z]{2}$/.test(n)) return n;
  return PAIS[n] || null;
}
function telefone(phone?: string | null, country?: string | null) {
  if (!phone) return null;
  let n = String(phone).replace(/\D/g, "");
  if (!n) return null;
  if (n.startsWith("00")) n = n.slice(2);
  const iso = pais(country);
  const prefixo = iso ? DDI[iso] : undefined;
  const local = iso ? LOCAL[iso] : undefined;
  if (iso && prefixo) {
    if (local && n.length === local) n = prefixo + n;
    else if (n.startsWith(prefixo) && n.length >= prefixo.length + 7) { /* já tem DDI */ }
    else if (n.length >= 11) { /* e.164 */ }
    else if (n.length >= 7) n = prefixo + n;
  }
  return n;
}

function texto(v: unknown) {
  return typeof v === "string" ? v : v == null ? "" : String(v);
}
function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

/** Aceita user_data/custom_data aninhados (formato dos funis) e o formato plano. */
function achatarCapi(bruto: Record<string, unknown>): Record<string, unknown> {
  const u = obj(bruto.user_data || bruto.userData);
  const c = obj(bruto.custom_data || bruto.customData);
  const nome = texto(bruto.firstName || bruto.first_name || u.firstName || u.first_name || u.name);
  return {
    ...bruto,
    eventName: bruto.eventName || bruto.event_name,
    eventId: bruto.eventId || bruto.event_id,
    eventSourceUrl: bruto.eventSourceUrl || bruto.event_source_url,
    funnelLanguage: bruto.funnelLanguage || bruto.funnel_language || bruto.language,
    clientIp: bruto.clientIp || bruto.client_ip || u.client_ip,
    email: bruto.email || u.email,
    phone: bruto.phone || u.phone,
    firstName: nome,
    lastName: bruto.lastName || bruto.last_name || u.lastName || u.last_name,
    country: bruto.country || u.country,
    city: bruto.city || u.city,
    state: bruto.state || u.state,
    zip: bruto.zip || u.zip,
    fbc: bruto.fbc || u.fbc,
    fbp: bruto.fbp || u.fbp,
    externalId: bruto.externalId || bruto.external_id || u.external_id || u.externalId,
    value: bruto.value ?? c.value,
    currency: bruto.currency || c.currency,
    contentName: bruto.contentName || bruto.content_name || c.content_name,
    contentIds: bruto.contentIds || bruto.content_ids || c.content_ids,
    contentType: bruto.contentType || bruto.content_type || c.content_type,
    contentCategory: bruto.contentCategory || bruto.content_category || c.content_category,
  };
}

async function escolherPixels(funil: string, url: string, host: string, opcoes: Opcoes): Promise<Pixel[]> {
  const h = host || hostDaUrl(url);
  const lingua = (opcoes.language || "en").toLowerCase();
  const pixels: Pixel[] = [];

  // O pixel segue o dominio. Se o dominio for de afiliado e estiver sem token,
  // herda o do produtor: antes o evento nao saia para ninguem, em silencio.
  let doHost: Pixel | null = null;
  let hostDeAfiliado = false;
  if (h) {
    doHost = await pixelDoHost(h, { statusNoVinculo: opcoes.statusNoVinculo }).catch(() => null);
    if (!doHost) hostDeAfiliado = await hostEhAfiliado(h).catch(() => false);
  }
  const produtor = funil ? await pixelDoProdutor(funil, lingua).catch(() => null) : null;
  const fonte = decidirFontePixel({
    temPixelDoDominio: Boolean(doHost),
    dominioEhDeAfiliado: hostDeAfiliado,
    temPixelDoProdutor: Boolean(produtor),
  });
  if (fonte === "dominio" && doHost && !pixels.some((p) => p.id === doHost.id)) pixels.push(doHost);
  if (fonte === "produtor" && produtor && !pixels.some((p) => p.id === produtor.id)) pixels.push(produtor);

  for (const extra of opcoes.extraPixels || []) {
    if (extra.id && extra.token && !pixels.some((p) => p.id === extra.id)) pixels.push(extra);
  }
  return pixels;
}

async function enviar(
  eventName: string,
  userData: Record<string, unknown>,
  custom: Record<string, unknown>,
  source: string | null,
  eventId: string | null,
  opcoes: Opcoes,
  pixels: Pixel[],
) {
  const timestamp = Math.floor(Date.now() / 1000);
  const finalId = eventId || `${eventName}_${timestamp}_${Math.random().toString(36).slice(2, 11)}`;
  const user_data: Record<string, unknown> = {};
  const email = userData.email as string | undefined;
  if (email) user_data.em = [hash(email)];
  const fone = telefone(userData.phone as string, userData.country as string);
  if (fone) user_data.ph = [hash(fone)];
  if (userData.firstName) {
    const nomes = String(userData.firstName).trim().split(/\s+/).filter(Boolean);
    if (nomes[0]) user_data.fn = [hash(nomes[0])];
    if (nomes.length > 1) user_data.ln = [hash(nomes.slice(1).join(" "))];
  }
  if (userData.lastName) user_data.ln = [hash(String(userData.lastName))];
  if (userData.ip) user_data.client_ip_address = userData.ip;
  if (userData.userAgent) user_data.client_user_agent = userData.userAgent;
  if (userData.fbc) user_data.fbc = userData.fbc;
  if (userData.fbp) user_data.fbp = userData.fbp;
  const iso = pais(userData.country as string);
  if (iso) user_data.country = [hash(iso)];
  const cidade = alfa(userData.city as string);
  if (cidade) user_data.ct = [hash(cidade)];
  const estado = alfa(userData.state as string);
  if (estado) user_data.st = [hash(estado)];
  if (userData.zip) user_data.zp = [hash(String(userData.zip).toLowerCase().replace(/\s+/g, ""))];
  if (userData.externalId) {
    const ids = (Array.isArray(userData.externalId) ? userData.externalId : [userData.externalId])
      .map((id) => hash(String(id)))
      .filter(Boolean);
    if (ids.length) user_data.external_id = ids;
  }

  const evento: Record<string, unknown> = {
    event_name: eventName,
    event_time: timestamp,
    event_id: finalId,
    action_source: "website",
    user_data,
    event_source_url: source || undefined,
  };
  if (Object.keys(custom).length) evento.custom_data = custom;

  const results: Array<Record<string, unknown>> = [];
  for (const pixel of pixels) {
    if (!pixel.token || pixel.token.length < 10) {
      results.push({ pixel: pixel.id, success: false, error: "token ausente", httpStatus: 0 });
      continue;
    }
    const body: Record<string, unknown> = { data: [evento] };
    if (opcoes.testEventCode) body.test_event_code = opcoes.testEventCode;
    const url = `https://graph.facebook.com/${apiVersion()}/${pixel.id}/events?access_token=${encodeURIComponent(pixel.token)}`;
    try {
      const response = await fetch(url, {
        method: "POST",
        // Prazo curto: a Meta às vezes não responde e a fila de retentativa já
        // cobre o reenvio. Sem prazo, o webhook ficava pendurado na venda.
        signal: AbortSignal.timeout(10_000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await response.json().catch(() => ({}));
      if (response.ok) results.push({ pixel: pixel.id, name: pixel.name, success: true, result: json, eventId: finalId });
      else results.push({ pixel: pixel.id, name: pixel.name, success: false, error: json, httpStatus: response.status });
    } catch (erro) {
      results.push({
        pixel: pixel.id,
        name: pixel.name,
        success: false,
        error: erro instanceof Error ? erro.message : "falha",
        httpStatus: 0,
      });
    }
  }
  return { results, eventId: finalId };
}

async function registrarLog(entrada: {
  eventName: string;
  eventId: string;
  contentName: string;
  funnel: string;
  funnelLanguage: string;
  audiencia: string;
  eventSourceUrl: string;
  principal: Record<string, unknown> | undefined;
  ok: boolean;
  recebidos: number;
  valor: number | null;
  moeda: string | null;
  fbc: string | null;
  fbp: string | null;
  ip: string | null;
  email: string | null;
  erro: string;
  /** Pedido da venda, quando o evento vem do webhook. Amarra o log ao histórico. */
  pedido?: string | null;
  /** Host cujo pixel recebeu o evento (RN036). */
  host?: string | null;
}) {
  await sql(
    `INSERT INTO capi_event_logs
      (event_name, event_id, content_name, funnel, funnel_language, audiencia, event_source_url,
       pixel_id, pixel_name, fb_success, fb_events_received, valor, moeda, fbc, fbp, ip_address, email, erro, pedido, host)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)`,
    [
      entrada.eventName, entrada.eventId, entrada.contentName || null, entrada.funnel || null,
      entrada.funnelLanguage || "en", entrada.audiencia || null, entrada.eventSourceUrl || null,
      entrada.principal ? String(entrada.principal.pixel) : null,
      entrada.principal ? String(entrada.principal.name || "") : null,
      entrada.ok, entrada.recebidos, entrada.valor, entrada.moeda,
      entrada.fbc, entrada.fbp, entrada.ip, entrada.email, entrada.erro || null,
      entrada.pedido || null, entrada.host || null,
    ],
  ).catch((e) => {
    // A trilha é auditoria, não caminho crítico: não derruba o envio, mas
    // precisa deixar rastro — antes falhava calada justamente quando o banco
    // estava com problema.
    console.error(
      `[capi] log não gravado (${entrada.eventName} ${entrada.eventId}):`,
      (e as Error).message,
    );
  });
}

function deveRetentar(results: Array<Record<string, unknown>>): boolean {
  return results.some((r) => {
    if (r.success) return false;
    // "token ausente" também entra na fila: é falha de entrega, não sucesso.
    // Antes ficava fora e o evento morria sem reenvio e sem rastro.
    const s = Number(r.httpStatus || 0);
    return s === 0 || s >= 500 || s === 429;
  });
}

async function enfileirarRetentativa(payload: Record<string, unknown>, host: string, erro: string) {
  const eventName = texto(payload.eventName || payload.event_name) || "Event";
  const eventId = texto(payload.eventId || payload.event_id) || null;
  await sql(
    `INSERT INTO capi_retentativas (event_name, event_id, payload, host, ultimo_erro)
     VALUES ($1, $2, $3::jsonb, $4, $5)`,
    [eventName, eventId, JSON.stringify(payload), host || null, erro.slice(0, 500)],
  ).catch((e) => {
    // Sem esta linha, uma falha ao enfileirar descartava o evento em silêncio.
    console.error(`[capi] retentativa não enfileirada (${eventName} ${eventId}):`, (e as Error).message);
  });
}

async function marcarResultado(retentativaId: number, ok: boolean, erro: string) {
  if (ok) {
    await sql(
      `UPDATE capi_retentativas SET resolvido = true, atualizado_em = now(), tentativas = tentativas + 1 WHERE id = $1`,
      [retentativaId],
    );
    return;
  }
  const rows = await sql<{ tentativas: number }>(
    `UPDATE capi_retentativas
        SET tentativas = tentativas + 1,
            ultimo_erro = $2,
            proxima_em = now() + make_interval(mins => CASE tentativas
              WHEN 0 THEN 1 WHEN 1 THEN 5 WHEN 2 THEN 15 WHEN 3 THEN 60 ELSE 240 END),
            resolvido = (tentativas + 1 >= $3),
            atualizado_em = now()
      WHERE id = $1
      RETURNING tentativas`,
    [retentativaId, erro.slice(0, 500), MAX_TENTATIVAS],
  );
  return rows[0]?.tentativas || 0;
}

/** Processa um evento recebido (funil ou webhook). */
export async function tratarCapi(req: Request, funilForcado?: string) {
  await garantirSchema();
  const body = achatarCapi((await req.json().catch(() => ({}))) as Record<string, unknown>);
  const eventName = texto(body.eventName || body.event_name);
  if (!eventName) return Response.json({ error: "eventName is required" }, { status: 400 });
  if (RUIDOSOS.has(eventName)) return Response.json({ success: true, skipped: true, reason: "noisy_engagement_event" });
  // CS-002: Purchase oficial sai só do webhook. O navegador não pode criar compra.
  if (/^(purchase|completepayment)$/i.test(eventName)) {
    return Response.json({ success: true, skipped: true, reason: "purchase_somente_webhook" });
  }

  const eventId = texto(body.eventId || body.event_id) || null;
  const eventSourceUrl = texto(body.eventSourceUrl || body.event_source_url) || null;
  const funnelLanguage = texto(body.funnelLanguage || body.funnel_language || "en").toLowerCase();
  const hostReq = hostDaRequisicao(req);
  const funnel = await funilDoEvento(
    funilForcado || texto(body.funnel || body.funil) || "",
    hostReq,
  );
  const headers = req.headers;
  const serverIp = (headers.get("x-forwarded-for") || "").split(",")[0].trim() || headers.get("cf-connecting-ip") || "";
  const clientIp = texto(body.clientIp);
  const ip = isIPv6(clientIp) ? clientIp : serverIp;
  const userAgent = headers.get("user-agent") || "";
  const testEventCode = texto(body.test_event_code) || null;
  const paginaEvento = texto(body.pagina) || (() => {
    try {
      const caminho = new URL(eventSourceUrl || "").pathname.replace(/^\/+/, "").replace(/\/+$/, "");
      return caminho.replace(/^(en|pt|es|fr|it|de|pt-iso|es-iso)\//, "").replace(/\/index\.html$/, "") || "";
    } catch {
      return "";
    }
  })();
  const hostEvento = hostReq || hostDaUrl(eventSourceUrl || "");
  let affEvento = affDoEvento(texto(body.aff || body.ref), eventSourceUrl);
  if (!affEvento) affEvento = await codigoDoDonoDoHost(hostEvento).catch(() => "");
  const slotEvento = slotDoEvento(texto(body.slot), paginaEvento);
  const daPagina = await pixelDaPagina({
    host: hostEvento,
    funil: funnel,
    idioma: funnelLanguage,
    slot: slotEvento,
    aff: affEvento,
    productCode: texto(body.product_code || body.productCode),
    pagina: paginaEvento,
  }).catch(() => null);
  // Mesma ordem de /api/pixel: produto > domínio > produtor.
  const pixels = daPagina?.pixel
    ? [daPagina.pixel]
    : await escolherPixels(funnel, eventSourceUrl || "", hostEvento, {
        language: funnelLanguage,
        testEventCode,
      });

  const custom: Record<string, unknown> = {};
  const value = body.value;
  if (value !== undefined && value !== null && value !== "") custom.value = Number(value);
  const currency = texto(body.currency);
  if (currency) custom.currency = currency;
  const contentName = texto(body.contentName || body.content_name);
  if (contentName) custom.content_name = contentName;
  const contentIds = body.contentIds || body.content_ids;
  if (contentIds) custom.content_ids = Array.isArray(contentIds) ? contentIds : [contentIds];
  const contentType = texto(body.contentType || body.content_type);
  if (contentType) custom.content_type = contentType;
  const contentCategory = texto(body.contentCategory || body.content_category);
  if (contentCategory) custom.content_category = contentCategory;

  const { results, eventId: idFinal } = await enviar(
    eventName,
    {
      email: body.email,
      phone: body.phone,
      firstName: body.firstName || body.first_name,
      lastName: body.lastName || body.last_name,
      country: body.country,
      city: body.city,
      state: body.state,
      zip: body.zip,
      ip,
      userAgent,
      fbc: body.fbc,
      fbp: body.fbp,
      externalId: body.externalId || body.external_id,
    },
    custom,
    eventSourceUrl,
    eventId,
    { language: funnelLanguage, testEventCode: testEventCode || undefined },
    pixels,
  );

  const ok = results.some((r) => r.success);
  const recebidos = results.reduce(
    (s, r) => s + Number((r.result as { events_received?: number } | undefined)?.events_received || (r.success ? 1 : 0)),
    0,
  );
  const audiencia =
    (hostReq && (await hostEhAfiliado(hostReq).catch(() => false))) || /[?&](aff|ref)=/i.test(eventSourceUrl || "")
      ? "afiliado"
      : "direto";
  const principal = results[0];

  await registrarLog({
    eventName,
    eventId: idFinal,
    contentName,
    funnel,
    funnelLanguage,
    audiencia,
    eventSourceUrl: eventSourceUrl || "",
    principal,
    ok,
    recebidos,
    valor: value === undefined || value === "" ? null : Number(value) || null,
    moeda: currency || null,
    fbc: texto(body.fbc) || null,
    fbp: texto(body.fbp) || null,
    ip: ip || null,
    email: texto(body.email) || null,
    erro: ok ? "" : JSON.stringify(principal?.error || "").slice(0, 500),
    host: hostReq || null,
  });

  if (pixels.length && !ok && deveRetentar(results)) {
    await enfileirarRetentativa(
      { ...body, aff: affEvento, slot: slotEvento, eventName, eventId: idFinal },
      hostEvento,
      JSON.stringify(principal?.error || ""),
    );
  }

  // TikTok no mesmo event_id. Falha aqui não muda a resposta da CAPI.
  await enviarTikTok({
    eventName,
    eventId: idFinal,
    url: eventSourceUrl,
    email: texto(body.email) || null,
    phone: texto(body.phone) || null,
    ip,
    userAgent,
    ttp: texto(body.ttp) || null,
    ttclid: texto(body.ttclid) || null,
    value: value === undefined || value === "" ? null : Number(value),
    currency: currency || null,
    contentName: contentName || null,
    host: hostReq,
    funil: funnel,
    idioma: funnelLanguage,
  }).catch(() => null);

  return Response.json({
    success: true,
    message: `Event ${eventName} sent to CAPI`,
    eventId: idFinal,
    language: funnelLanguage,
    sent: ok,
    results,
  });
}

/**
 * Funil confiável para resolver pixel e montar a fila.
 *
 * O webhook não traz URL e `metadata.utm_campaign` quase nunca é o slug do
 * funil: cai no literal "perfectpay", que não existe em `pixel_produtor` e
 * zera a resolução. O host (do metadata ou do código do afiliado) é a fonte
 * que realmente aponta para um funil cadastrado, então ele manda.
 */
export async function funilDoEvento(funil: string, host: string): Promise<string> {
  const informado = String(funil || "").trim().toLowerCase();
  if (host) {
    const doHost = await funilDoHost(host).catch(() => "");
    if (doHost) return doHost;
  }
  return informado;
}

/** CS-002: compra aprovada no webhook dispara Purchase na CAPI. */
export async function compraNoCapi(entrada: {
  email: string;
  phone?: string | null;
  nome?: string | null;
  valor: number;
  moeda: string;
  produto: string;
  pedido: string;
  fbc?: string | null;
  fbp?: string | null;
  funil: string;
  idioma?: string;
  url?: string | null;
  afiliado: boolean;
  codigo?: string | null;
  clientIp?: string | null;
  /** Host já resolvido pelo chamador (RN031): tem prioridade sobre url/código. */
  host?: string | null;
  /** Status do domínio no momento da visita (RN033); 'ativo' mantém o pixel. */
  statusNoVinculo?: string | null;
  /** Código do produto PP (RN039): prioridade máxima na resolução de pixel. */
  productCode?: string | null;
  /** Afiliado dono do código (RN039): junto com productCode resolve pixel_produto. */
  afiliadoId?: number | null;
}) {
  const lingua = (entrada.idioma || "en").toLowerCase();

  // RN039: pixel por produto tem PRIORIDADE. O product.code chega em 95%+
  // dos webhooks e identifica o pixel sem depender do domínio da venda.
  const doProduto = await pixelDoProduto(entrada.afiliadoId, entrada.productCode).catch(() => null);

  // Fallback: resolução por domínio (sck > url > código) + produtor.
  let host = (entrada.host || "").trim();
  if (!host) host = hostDaUrl(entrada.url || "");
  if (!host && entrada.codigo) {
    host = (await hostDoCodigo(entrada.codigo).catch(() => "")) || "";
  }
  const funil = await funilDoEvento(entrada.funil, host);
  let pixels: Pixel[];
  if (doProduto) {
    // Pixel resolvido pelo produto: não precisa da cadeia de domínio.
    pixels = [doProduto];
  } else {
    // Sem mapeamento produto→pixel: cai no mecanismo de domínio + produtor.
    pixels = await escolherPixels(funil, entrada.url || "", host, {
      language: lingua,
      statusNoVinculo: entrada.statusNoVinculo || null,
    });
  }
  const partes = (entrada.nome || "").trim().split(/\s+/).filter(Boolean);
  const { results, eventId } = await enviar(
    "Purchase",
    {
      email: entrada.email,
      phone: entrada.phone,
      firstName: partes[0],
      lastName: partes.slice(1).join(" "),
      fbc: entrada.fbc,
      fbp: entrada.fbp,
      externalId: entrada.pedido,
      // IP de quem comprou (não o do webhook): é sinal de correspondência da
      // Meta. `enviar` lê `ip`, não `clientIp`.
      ip: entrada.clientIp || undefined,
    },
    {
      value: entrada.valor,
      currency: entrada.moeda,
      content_name: entrada.produto,
      content_ids: [entrada.pedido],
      content_type: "product",
    },
    entrada.url || null,
    entrada.pedido,
    { language: lingua },
    pixels,
  );
  const ok = results.some((r) => r.success);
  const recebidos = results.reduce(
    (s, r) => s + Number((r.result as { events_received?: number } | undefined)?.events_received || (r.success ? 1 : 0)),
    0,
  );
  const principal = results[0];
  // Mesmo motivo do tratarCapi: lista de pixels vazia não pode descartar a
  // venda. `results` vazio + `pixels.length` barrava o enfileiramento e o
  // Purchase de uma venda aprovada sumia sem fila e sem erro.
  const semPixel = pixels.length === 0;
  const motivo = JSON.stringify(principal?.error || (semPixel ? "sem pixel" : ""));
  await registrarLog({
    eventName: "Purchase",
    eventId,
    contentName: entrada.produto,
    funnel: funil,
    funnelLanguage: lingua,
    audiencia: entrada.afiliado ? "afiliado" : "direto",
    eventSourceUrl: entrada.url || "",
    principal,
    ok,
    recebidos,
    valor: entrada.valor,
    moeda: entrada.moeda,
    fbc: entrada.fbc || null,
    fbp: entrada.fbp || null,
    ip: entrada.clientIp || null,
    email: entrada.email,
    erro: ok ? "" : motivo.slice(0, 500),
    pedido: entrada.pedido,
    host: host || null,
  });
  if (!ok && (semPixel || deveRetentar(results))) {
    await enfileirarRetentativa(
      {
        eventName: "Purchase",
        eventId,
        email: entrada.email,
        phone: entrada.phone,
        firstName: partes[0],
        lastName: partes.slice(1).join(" "),
        fbc: entrada.fbc,
        fbp: entrada.fbp,
        externalId: entrada.pedido,
        value: entrada.valor,
        currency: entrada.moeda,
        contentName: entrada.produto,
        contentIds: [entrada.pedido],
        contentType: "product",
        eventSourceUrl: entrada.url || null,
        funnelLanguage: lingua,
        funnel: funil,
        // Sem isto, o reprocessamento perdia o vinculo com a venda no histórico.
        pedido: entrada.pedido,
        // Snapshot do vínculo para a retentativa manter o pixel do domínio da
        // visita (RN033/RN035) e não recalcular por status atual.
        statusNoVinculo: entrada.statusNoVinculo || null,
        // RN039: preserva product_code + afiliado_id para a retentativa usar
        // o mesmo pixel_produto, sem recalcular por domínio.
        productCode: entrada.productCode || null,
        afiliadoId: entrada.afiliadoId || null,
        codigo: entrada.codigo || null,
        clientIp: entrada.clientIp || null,
      },
      host,
      motivo,
    );
  }
  return { ok, eventId, results };
}

/** Reprocessa a fila de retentativas (chamado pelo cron). */
export async function processarRetentativas(limite = 20) {
  await garantirSchema();
  const rows = await sql<{ id: number; payload: Record<string, unknown>; host: string | null }>(
    `SELECT id, payload, host FROM capi_retentativas
      WHERE resolvido = false AND proxima_em <= now()
      ORDER BY proxima_em ASC LIMIT $1`,
    [limite],
  );
  let enviados = 0;
  let falhas = 0;
  for (const r of rows) {
    const p = obj(r.payload);
    const eventName = texto(p.eventName) || "Event";
    const eventId = texto(p.eventId) || null;
    const lingua = texto(p.funnelLanguage || p.language || "en").toLowerCase();
    const funnel = texto(p.funnel || "");
    const url = texto(p.eventSourceUrl) || null;
    // RN039: retentativa também tenta pixel por produto primeiro.
    let retryAfiliadoId = typeof p.afiliadoId === "number" ? p.afiliadoId : null;
    const retryProductCode = texto(p.productCode || p.product_code) || null;
    if (!retryAfiliadoId && texto(p.codigo)) {
      retryAfiliadoId = await afiliadoDoCodigo(texto(p.codigo)).catch(() => null);
    }
    const doProdutoRetry = await pixelDoProduto(retryAfiliadoId, retryProductCode).catch(() => null);
    const hostRetry = r.host || hostDaUrl(url || "");
    let affRetry = affDoEvento(texto(p.aff || p.ref), url);
    if (!affRetry) affRetry = await codigoDoDonoDoHost(hostRetry).catch(() => "");
    const paginaRetry = texto(p.pagina) || (() => {
      try {
        const caminho = new URL(url || "").pathname.replace(/^\/+/, "").replace(/\/+$/, "");
        return caminho.replace(/^(en|pt|es|fr|it|de|pt-iso|es-iso)\//, "").replace(/\/index\.html$/, "") || "";
      } catch {
        return "";
      }
    })();
    const daPaginaRetry = doProdutoRetry
      ? null
      : await pixelDaPagina({
          host: hostRetry,
          funil: funnel,
          idioma: lingua,
          slot: slotDoEvento(texto(p.slot), paginaRetry),
          aff: affRetry,
          productCode: retryProductCode || "",
          pagina: paginaRetry,
        }).catch(() => null);
    let pixels: Pixel[];
    if (doProdutoRetry) {
      pixels = [doProdutoRetry];
    } else if (daPaginaRetry?.pixel) {
      pixels = [daPaginaRetry.pixel];
    } else {
      pixels = await escolherPixels(funnel, url || "", hostRetry, {
        language: lingua,
        statusNoVinculo: texto(p.statusNoVinculo) || null,
      });
    }
    const custom: Record<string, unknown> = {};
    if (p.value !== undefined && p.value !== null && p.value !== "") custom.value = Number(p.value);
    if (texto(p.currency)) custom.currency = texto(p.currency);
    if (texto(p.contentName)) custom.content_name = texto(p.contentName);
    if (p.contentIds) custom.content_ids = Array.isArray(p.contentIds) ? p.contentIds : [p.contentIds];
    if (texto(p.contentType)) custom.content_type = texto(p.contentType);

    const { results, eventId: idFinal } = await enviar(
      eventName,
      {
        email: p.email,
        phone: p.phone,
        firstName: p.firstName,
        lastName: p.lastName,
        country: p.country,
        city: p.city,
        state: p.state,
        zip: p.zip,
        ip: p.clientIp,
        userAgent: p.userAgent,
        fbc: p.fbc,
        fbp: p.fbp,
        externalId: p.externalId,
      },
      custom,
      url,
      eventId,
      { language: lingua },
      pixels,
    );
  // Sem pixel nenhum o evento não sai: enfileirar é o único jeito de não
  // perder a venda em silêncio. `results` vazio fazia `deveRetentar` responder
  // false e a condição `pixels.length` barrava — o Purchase evaporava: venda
  // gravada, nenhum log, nada na fila. Acontecia sempre que o funil derivado
  // não casava com `pixel_produtor` (webhook sem URL cai em "perfectpay").
  const semPixel = pixels.length === 0;
  const ok = results.some((x) => x.success);
  const principal = results[0];
  const motivo = JSON.stringify(principal?.error || (semPixel ? "sem pixel" : ""));
  if (ok) enviados++;
  else falhas++;
  await registrarLog({
    eventName,
    eventId: idFinal,
    contentName: texto(p.contentName),
    funnel,
    funnelLanguage: lingua,
    audiencia: "",
    eventSourceUrl: url || "",
    principal,
    ok,
    recebidos: results.reduce(
      (s, x) => s + Number((x.result as { events_received?: number } | undefined)?.events_received || (x.success ? 1 : 0)),
      0,
    ),
    valor: p.value === undefined || p.value === null || p.value === "" ? null : Number(p.value) || null,
    moeda: texto(p.currency) || null,
    fbc: texto(p.fbc) || null,
    fbp: texto(p.fbp) || null,
    ip: null,
    email: texto(p.email) || null,
    erro: ok ? "" : motivo.slice(0, 500),
    pedido: texto(p.pedido) || texto(p.externalId) || null,
    host: r.host || null,
  });
  if (!ok && (semPixel || deveRetentar(results))) {
    // Reprocessamento ainda sem pixel: enfileirar criaria linha nova e a atual
    // ficaria presa em "não resolvida" para sempre. Só adia a própria linha.
    if (!semPixel) {
      await enfileirarRetentativa(
        { ...p, eventName, eventId: idFinal, funnelLanguage: lingua },
        r.host || "",
        motivo,
      );
    }
    // Sem isso a linha nunca resolveria e a fila releeria para sempre: adia a
    // própria com espera curta até haver pixel (marcarResultado false queimaria
    // uma tentativa e o evento sumiria no teto de 5).
    await marcarResultado(r.id, false, motivo);
  } else {
    await marcarResultado(r.id, ok, JSON.stringify(principal?.error || ""));
  }
  }

  return { processadas: rows.length, enviados, falhas };
}
