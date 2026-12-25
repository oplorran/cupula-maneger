export const CAMPOS_UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

export type CampoUtm = (typeof CAMPOS_UTM)[number];

export type UtmVenda = {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  utm_origem: "webhook" | "jornada" | null;
};

const VAZIO: UtmVenda = {
  utm_source: null,
  utm_medium: null,
  utm_campaign: null,
  utm_content: null,
  utm_term: null,
  utm_origem: null,
};

function texto(v: unknown): string {
  return String(v ?? "").trim();
}

function objeto(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

export function utmDoPayload(payload: unknown): UtmVenda {
  const raiz = objeto(payload);
  const metadata = objeto(raiz.metadata);
  const lido: UtmVenda = { ...VAZIO };
  for (const campo of CAMPOS_UTM) {
    const valor = texto(metadata[campo] ?? raiz[campo]);
    lido[campo] = valor || null;
  }
  if (lido.utm_source || lido.utm_campaign) {
    lido.utm_origem = texto(raiz._utm_origem) === "jornada" ? "jornada" : "webhook";
  }
  return lido;
}

export function payloadTemUtm(payload: unknown): boolean {
  const utm = utmDoPayload(payload);
  return Boolean(utm.utm_source || utm.utm_campaign);
}

function utmDeTextoUrl(url: string): Partial<Record<CampoUtm, string>> {
  try {
    const u = new URL(url, "https://cupula.local");
    const out: Partial<Record<CampoUtm, string>> = {};
    for (const campo of CAMPOS_UTM) {
      const valor = texto(u.searchParams.get(campo));
      if (valor) out[campo] = valor;
    }
    return out;
  } catch {
    return {};
  }
}

export function utmDeEvento(evento: { metadata?: unknown; page_url?: string | null }): UtmVenda {
  const metadata = objeto(evento.metadata);
  const query = objeto(metadata.query);
  const daUrl = utmDeTextoUrl(String(evento.page_url || ""));
  const lido: UtmVenda = { ...VAZIO };
  for (const campo of CAMPOS_UTM) {
    const valor = texto(query[campo] ?? metadata[campo] ?? daUrl[campo]);
    lido[campo] = valor || null;
  }
  if (lido.utm_source || lido.utm_campaign) lido.utm_origem = "jornada";
  return lido;
}

function assinatura(utm: UtmVenda): string {
  return `${utm.utm_source || ""}|${utm.utm_campaign || ""}`;
}

export function escolherUtmUnica(candidatos: UtmVenda[]): UtmVenda | null {
  const validos = candidatos.filter((c) => c.utm_source || c.utm_campaign);
  if (!validos.length) return null;
  const chaves = new Set(validos.map(assinatura));
  if (chaves.size > 1) return null;
  return validos[0];
}

export function mesclarUtmNoPayload(payload: unknown, utm: UtmVenda): Record<string, unknown> {
  const raiz = { ...objeto(payload) };
  const metadata = { ...objeto(raiz.metadata) };
  for (const campo of CAMPOS_UTM) {
    if (!texto(metadata[campo]) && utm[campo]) metadata[campo] = utm[campo];
  }
  raiz.metadata = metadata;
  raiz._utm_origem = "jornada";
  return raiz;
}

export function utmVazia(): UtmVenda {
  return { ...VAZIO };
}
