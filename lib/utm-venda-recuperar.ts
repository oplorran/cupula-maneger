import { sql } from "./db";
import {
  escolherUtmUnica,
  utmDeEvento,
  utmDoPayload,
  utmVazia,
  type UtmVenda,
} from "./utm-venda";

function texto(v: unknown): string {
  return String(v ?? "").trim();
}

export function chaveRecuperacaoUtm(sck?: string | null, funil?: string | null): string {
  return `${texto(sck)}|${texto(funil).toLowerCase()}`;
}

function utmDeLead(lead: {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
}): UtmVenda {
  return {
    utm_source: texto(lead.utm_source) || null,
    utm_medium: texto(lead.utm_medium) || null,
    utm_campaign: texto(lead.utm_campaign) || null,
    utm_content: texto(lead.utm_content) || null,
    utm_term: texto(lead.utm_term) || null,
    utm_origem: "jornada",
  };
}

function mesmoFunil(funilEvento: string | null | undefined, funilAlvo: string): boolean {
  if (!funilAlvo) return true;
  const atual = texto(funilEvento).toLowerCase();
  return !atual || atual === funilAlvo;
}

export async function recuperarUtmEmLote(
  itens: Array<{ sck?: string | null; funil?: string | null }>,
): Promise<Map<string, UtmVenda | null>> {
  const saida = new Map<string, UtmVenda | null>();
  const visitors = [...new Set(itens.map((i) => texto(i.sck)).filter((sck) => sck.length >= 6))];
  if (!visitors.length) return saida;

  const eventos = await sql<{
    visitor_id: string;
    metadata: unknown;
    page_url: string | null;
    funil: string | null;
  }>(
    `SELECT visitor_id, metadata, page_url, funil
       FROM funnel_events
      WHERE visitor_id = ANY($1::text[])
      ORDER BY criado_em ASC`,
    [visitors],
  );

  const porVisitor = new Map<string, typeof eventos>();
  for (const evento of eventos) {
    const lista = porVisitor.get(evento.visitor_id) || [];
    lista.push(evento);
    porVisitor.set(evento.visitor_id, lista);
  }

  const semEvento: string[] = [];
  for (const item of itens) {
    const sck = texto(item.sck);
    if (sck.length < 6) continue;
    const chave = chaveRecuperacaoUtm(sck, item.funil);
    if (saida.has(chave)) continue;
    const funilAlvo = texto(item.funil).toLowerCase();
    const daJornada = (porVisitor.get(sck) || [])
      .filter((e) => mesmoFunil(e.funil, funilAlvo))
      .map((e) => utmDeEvento(e));
    const unica = escolherUtmUnica(daJornada);
    if (unica) {
      saida.set(chave, unica);
      continue;
    }
    if (daJornada.some((u) => u.utm_source || u.utm_campaign)) {
      saida.set(chave, null);
      continue;
    }
    semEvento.push(sck);
  }

  const faltando = [...new Set(semEvento)];
  if (!faltando.length) return saida;

  const leads = await sql<{
    visitor_id: string;
    utm_source: string | null;
    utm_medium: string | null;
    utm_campaign: string | null;
    utm_content: string | null;
    utm_term: string | null;
    funil: string | null;
  }>(
    `SELECT visitor_id, utm_source, utm_medium, utm_campaign, utm_content, utm_term, funil
       FROM leads
      WHERE visitor_id = ANY($1::text[])
      ORDER BY criado_em ASC`,
    [faltando],
  );
  const leadsPorVisitor = new Map<string, typeof leads>();
  for (const lead of leads) {
    const lista = leadsPorVisitor.get(lead.visitor_id) || [];
    lista.push(lead);
    leadsPorVisitor.set(lead.visitor_id, lista);
  }

  for (const item of itens) {
    const sck = texto(item.sck);
    const chave = chaveRecuperacaoUtm(sck, item.funil);
    if (saida.has(chave) || sck.length < 6) continue;
    const funilAlvo = texto(item.funil).toLowerCase();
    const dosLeads = (leadsPorVisitor.get(sck) || [])
      .filter((l) => mesmoFunil(l.funil, funilAlvo))
      .map(utmDeLead);
    saida.set(chave, escolherUtmUnica(dosLeads));
  }
  return saida;
}

export async function recuperarUtmDaJornada(sck: string | null | undefined, funil?: string | null): Promise<UtmVenda | null> {
  const visitor = texto(sck);
  if (!visitor || visitor.length < 6) return null;
  const mapa = await recuperarUtmEmLote([{ sck: visitor, funil }]);
  return mapa.get(chaveRecuperacaoUtm(visitor, funil)) || null;
}

export async function utmEfetivaDaVenda(payload: unknown, sck?: string | null, funil?: string | null): Promise<UtmVenda> {
  const doWebhook = utmDoPayload(payload);
  if (doWebhook.utm_source || doWebhook.utm_campaign) return doWebhook;
  const recuperada = await recuperarUtmDaJornada(sck, funil).catch(() => null);
  return recuperada || utmVazia();
}
