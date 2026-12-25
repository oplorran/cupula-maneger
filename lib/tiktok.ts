import { createHash } from "crypto";
import { sql } from "./db";
import { garantirSchema } from "./schema";
import { decifrar } from "./cripto";
import { hostDaRequisicao, hostDaUrl, normalizarHost, funilDoHost } from "./pixel-resolver";

/**
 * TikTok Events API (server-side), no mesmo papel da CAPI da Meta.
 *
 * O token nunca sai para o funil. O browser só recebe o pixel id em /api/pixel.
 * Falha de TikTok não derruba CAPI nem o webhook: o Purchase da Meta continua
 * sendo a fonte principal, e o TikTok é o segundo canal.
 */

export type PixelTikTok = { id: string; token: string; name: string };

const MAPA_EVENTO: Record<string, string> = {
  PageView: "Pageview",
  ViewContent: "ViewContent",
  Lead: "SubmitForm",
  CompleteRegistration: "CompleteRegistration",
  AddToCart: "AddToCart",
  InitiateCheckout: "InitiateCheckout",
  Purchase: "CompletePayment",
};

function hash(dado?: string | null) {
  if (!dado) return null;
  const n = String(dado).trim().toLowerCase();
  if (!n) return null;
  return createHash("sha256").update(n).digest("hex");
}

export function eventoTikTok(nome: string): string {
  return MAPA_EVENTO[nome] || nome;
}

export async function tiktokDoHost(hostBruto: string): Promise<PixelTikTok | null> {
  const host = normalizarHost(hostBruto);
  if (!host) return null;
  await garantirSchema();

  const af = await sql<{ tiktok_pixel_id: string | null; tiktok_token: string | null }>(
    `SELECT tiktok_pixel_id, tiktok_token FROM afiliado_dominios
      WHERE lower(host) = $1 AND status = 'ativo' LIMIT 1`,
    [host],
  );
  if (af[0]) {
    const id = String(af[0].tiktok_pixel_id || "").trim();
    const token = decifrar(String(af[0].tiktok_token || ""));
    if (id && token) return { id, token, name: `TikTok afiliado ${host}` };
  }

  const sis = await sql<{ tiktok_pixel_id: string | null; tiktok_token: string | null }>(
    `SELECT tiktok_pixel_id, tiktok_token FROM dominios_sistema
      WHERE lower(host) = $1 AND status = 'ativo' LIMIT 1`,
    [host],
  );
  if (sis[0]) {
    const id = String(sis[0].tiktok_pixel_id || "").trim();
    const token = decifrar(String(sis[0].tiktok_token || ""));
    if (id && token) return { id, token, name: `TikTok sistema ${host}` };
  }
  return null;
}

export async function tiktokIdDoHost(hostBruto: string): Promise<string> {
  const host = normalizarHost(hostBruto);
  if (!host) return "";
  await garantirSchema();
  const af = await sql<{ tiktok_pixel_id: string | null }>(
    `SELECT tiktok_pixel_id FROM afiliado_dominios WHERE lower(host) = $1 LIMIT 1`,
    [host],
  );
  if (af[0]?.tiktok_pixel_id) return String(af[0].tiktok_pixel_id).trim();
  const sis = await sql<{ tiktok_pixel_id: string | null }>(
    `SELECT tiktok_pixel_id FROM dominios_sistema WHERE lower(host) = $1 LIMIT 1`,
    [host],
  );
  return String(sis[0]?.tiktok_pixel_id || "").trim();
}

async function tiktokDoProdutor(funil: string, idioma = "en"): Promise<PixelTikTok | null> {
  const f = String(funil || "").trim().toLowerCase();
  if (!f) return null;
  await garantirSchema();
  const rows = await sql<{ tiktok_pixel_id: string | null; tiktok_token: string | null; nome: string | null }>(
    `SELECT tiktok_pixel_id, tiktok_token, nome FROM pixel_produtor
      WHERE funil = $1 AND (idioma = $2 OR idioma = 'en')
      ORDER BY CASE WHEN idioma = $2 THEN 0 ELSE 1 END
      LIMIT 1`,
    [f, String(idioma || "en").toLowerCase()],
  );
  if (!rows[0]) return null;
  const id = String(rows[0].tiktok_pixel_id || "").trim();
  const token = decifrar(String(rows[0].tiktok_token || ""));
  if (!id || !token) return null;
  return { id, token, name: rows[0].nome || `TikTok produtor ${f}` };
}

export async function resolverTikTok(entrada: {
  host?: string | null;
  url?: string | null;
  funil?: string | null;
  idioma?: string | null;
}): Promise<PixelTikTok | null> {
  const host = normalizarHost(entrada.host || "") || hostDaUrl(entrada.url || "");
  if (host) {
    const doHost = await tiktokDoHost(host).catch(() => null);
    if (doHost) return doHost;
  }
  const funil = String(entrada.funil || "").trim().toLowerCase() || (host ? await funilDoHost(host).catch(() => "") : "");
  if (funil) return tiktokDoProdutor(funil, entrada.idioma || "en").catch(() => null);
  return null;
}

async function registrarTikTok(linha: {
  eventName: string;
  eventId: string;
  pixelId: string;
  funil: string;
  ok: boolean;
  erro: string;
  url: string;
}) {
  await sql(
    `INSERT INTO tiktok_event_logs (event_name, event_id, pixel_id, funil, sucesso, erro, page_url)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [linha.eventName, linha.eventId, linha.pixelId, linha.funil || null, linha.ok, linha.erro || null, linha.url || null],
  ).catch(() => {});
}

export async function enviarTikTok(entrada: {
  eventName: string;
  eventId?: string | null;
  url?: string | null;
  email?: string | null;
  phone?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  ttp?: string | null;
  ttclid?: string | null;
  value?: number | null;
  currency?: string | null;
  contentName?: string | null;
  host?: string | null;
  funil?: string | null;
  idioma?: string | null;
}): Promise<{ ok: boolean; skipped?: boolean; pixelId?: string; erro?: string }> {
  const pixel = await resolverTikTok(entrada);
  if (!pixel) return { ok: false, skipped: true, erro: "sem_pixel" };

  const eventId = String(entrada.eventId || `${entrada.eventName}_${Date.now()}`);
  const corpo = {
    event_source: "web",
    event_source_id: pixel.id,
    data: [
      {
        event: eventoTikTok(entrada.eventName),
        event_time: Math.floor(Date.now() / 1000),
        event_id: eventId,
        user: {
          email: hash(entrada.email) || undefined,
          phone: hash(entrada.phone) || undefined,
          ttp: entrada.ttp || undefined,
          ttclid: entrada.ttclid || undefined,
          ip: entrada.ip || undefined,
          user_agent: entrada.userAgent || undefined,
        },
        page: { url: entrada.url || undefined },
        properties: {
          value: entrada.value ?? undefined,
          currency: entrada.currency || undefined,
          content_name: entrada.contentName || undefined,
        },
      },
    ],
  };

  try {
    const r = await fetch("https://business-api.tiktok.com/open_api/v1.3/event/track/", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Access-Token": pixel.token },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(10000),
    });
    const j = (await r.json().catch(() => ({}))) as { code?: number; message?: string };
    const ok = r.ok && (j.code === 0 || j.code === undefined);
    await registrarTikTok({
      eventName: entrada.eventName,
      eventId,
      pixelId: pixel.id,
      funil: String(entrada.funil || ""),
      ok,
      erro: ok ? "" : String(j.message || r.status),
      url: String(entrada.url || ""),
    });
    return { ok, pixelId: pixel.id, erro: ok ? undefined : String(j.message || r.status) };
  } catch (erro) {
    const msg = erro instanceof Error ? erro.message : "rede";
    await registrarTikTok({
      eventName: entrada.eventName,
      eventId,
      pixelId: pixel.id,
      funil: String(entrada.funil || ""),
      ok: false,
      erro: msg,
      url: String(entrada.url || ""),
    });
    return { ok: false, pixelId: pixel.id, erro: msg };
  }
}

export async function tratarTikTok(req: Request) {
  await garantirSchema();
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const eventName = String(b.event_name || b.eventName || "").trim();
  if (!eventName) return Response.json({ ok: false, motivo: "evento" }, { status: 400 });
  if (/^(purchase|completepayment)$/i.test(eventName)) {
    return Response.json({ ok: true, skipped: true, reason: "purchase_somente_webhook" });
  }

  const host = hostDaRequisicao(req);
  const resultado = await enviarTikTok({
    eventName,
    eventId: String(b.event_id || b.eventId || "") || null,
    url: String(b.event_source_url || b.page_url || b.url || "") || null,
    email: String(b.email || "") || null,
    phone: String(b.phone || "") || null,
    ip: (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "",
    userAgent: req.headers.get("user-agent") || "",
    ttp: String(b.ttp || "") || null,
    ttclid: String(b.ttclid || "") || null,
    value: b.value == null || b.value === "" ? null : Number(b.value),
    currency: String(b.currency || "") || null,
    contentName: String(b.content_name || b.contentName || b.slot || "") || null,
    host,
    funil: String(b.funil || b.funnel || "") || null,
    idioma: String(b.language || b.funnel_language || "en"),
  });

  return Response.json({
    ok: true,
    skipped: Boolean(resultado.skipped),
    sent: resultado.ok,
    pixel_id: resultado.pixelId || null,
    erro: resultado.erro || null,
  });
}

/** Purchase do webhook: mesmo pedido da CAPI, canal TikTok. Fail-open. */
export async function compraNoTikTok(entrada: {
  email: string;
  phone?: string | null;
  valor: number;
  moeda: string;
  produto: string;
  pedido: string;
  url?: string | null;
  host?: string | null;
  funil: string;
  idioma?: string;
  codigo?: string | null;
  clientIp?: string | null;
}) {
  return enviarTikTok({
    eventName: "Purchase",
    eventId: entrada.pedido,
    url: entrada.url,
    email: entrada.email,
    phone: entrada.phone,
    ip: entrada.clientIp,
    value: entrada.valor,
    currency: entrada.moeda,
    contentName: entrada.produto,
    host: entrada.host,
    funil: entrada.funil,
    idioma: entrada.idioma,
  });
}
