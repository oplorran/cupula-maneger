import { sql } from "./db";
import { garantirSchema } from "./schema";

/**
 * Enriquecimento do comprador a partir do navegador.
 *
 * O comprador aprovado cai na pagina de upsell, que roda no MESMO navegador e
 * ainda tem os cookies `_fbc`/`_fbp`. Ela manda esses valores para ca, e o
 * Purchase passa a sair com eles — e o principal sinal de correspondencia da
 * Meta.
 *
 * Por que nao gravar direto na venda: o upsell roda depois do checkout e antes
 * do webhook. Quando o enriquecimento chega, a venda ainda nao existe; quando o
 * webhook chega, o enriquecimento pode nao ter chegado. As duas ordens precisam
 * funcionar, entao o dado fica numa tabela propria, chaveada pelo e-mail, e
 * cada lado le dali.
 */

/** O `_fbc` só vale na forma `fb.<subdominio>.<timestamp>.<fbclid>`. */
export function normalizarFbc(bruto: string): string | null {
  const v = String(bruto || "").trim();
  if (!v) return null;
  // Aceita o `fbclid` cru (o funil as vezes guarda só ele).
  if (!v.startsWith("fb.")) return /^[A-Za-z0-9_-]{10,}$/.test(v) ? `fb.1.${Date.now()}.${v}` : null;
  const partes = v.split(".");
  if (partes.length < 4) return null;
  const clid = partes.slice(3).join(".");
  if (!/^[A-Za-z0-9_-]{6,}$/.test(clid)) return null;
  const sub = /^[0-9]+$/.test(partes[1] || "") ? partes[1] : "1";
  const quando = /^[0-9]+$/.test(partes[2] || "") ? partes[2] : String(Date.now());
  return `fb.${sub}.${quando}.${clid}`;
}

export function normalizarFbp(bruto: string): string | null {
  const v = String(bruto || "").trim();
  return /^fb\.[0-9]+\.[0-9]+\.[A-Za-z0-9_-]+$/.test(v) ? v : null;
}

export type Enriquecimento = {
  fbc: string | null;
  fbp: string | null;
  visitorId: string | null;
  ip: string | null;
  userAgent: string | null;
};

const LIMITE_POR_IP = 20;
const JANELA_LIMITE_MS = 60_000;
const janela: Map<string, number[]> = new Map();

/**
 * Freio por IP, em memória.
 *
 * A rota é pública e não custa banco de verdade, mas sem freio vira escrita
 * ilimitada: é a mesma razão (e o mesmo formato) do freio de login. Em memória
 * basta enquanto a instância for única; com mais de uma, isto vira tabela.
 */
export function contarAcesso(ip: string): boolean {
  const agora = Date.now();
  const lista = (janela.get(ip) || []).filter((t) => agora - t < JANELA_LIMITE_MS);
  if (lista.length >= LIMITE_POR_IP) {
    janela.set(ip, lista);
    return false;
  }
  lista.push(agora);
  janela.set(ip, lista);
  // Poda barata: o mapa é pequeno e varrer a cada chamada seria pior.
  if (janela.size > 5000) {
    for (const [k, v] of janela) if (!v.length || agora - v[v.length - 1] > JANELA_LIMITE_MS) janela.delete(k);
  }
  return true;
}

/** Grava (ou completa) o enriquecimento. Não sobrescreve o que já existe. */
export async function guardarEnriquecimento(email: string, dado: Enriquecimento): Promise<void> {
  const e = String(email || "").trim().toLowerCase();
  if (!e) return;
  await garantirSchema();
  await sql(
    `INSERT INTO enriquecimentos (email, fbc, fbp, visitor_id, ip_address, user_agent)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (email) DO UPDATE SET
       fbc = COALESCE(enriquecimentos.fbc, EXCLUDED.fbc),
       fbp = COALESCE(enriquecimentos.fbp, EXCLUDED.fbp),
       visitor_id = COALESCE(enriquecimentos.visitor_id, EXCLUDED.visitor_id),
       ip_address = COALESCE(enriquecimentos.ip_address, EXCLUDED.ip_address),
       user_agent = COALESCE(enriquecimentos.user_agent, EXCLUDED.user_agent),
       atualizado_em = now()`,
    [e, dado.fbc, dado.fbp, dado.visitorId, dado.ip, dado.userAgent],
  );
}

/**
 * Repassa o enriquecimento para as vendas do e-mail.
 *
 * Janela de 24 h: o comprador enriquece minutos depois do checkout, então o
 * alcance é curto de propósito — e um e-mail repetido meses depois não
 * reescreve venda velha.
 */
export async function repassarParaVendas(email: string): Promise<number> {
  const e = String(email || "").trim().toLowerCase();
  if (!e) return 0;
  // RETURNING porque `sql()` devolve só as linhas — sem ele a contagem vinha 0.
  const rows = await sql(
    `UPDATE vendas v SET
       fbc = COALESCE(v.fbc, en.fbc),
       fbp = COALESCE(v.fbp, en.fbp),
       atualizado_em = now()
     FROM enriquecimentos en
     WHERE en.email = $1
       AND lower(v.email) = en.email
       AND v.criado_em >= now() - interval '24 hours'
     RETURNING v.pedido`,
    [e],
  );
  return rows.length;
}

/** Enriquecimento recente do e-mail (24 h), para o webhook aproveitar. */
export async function enriquecimentoDoEmail(email: string): Promise<Enriquecimento | null> {
  const e = String(email || "").trim().toLowerCase();
  if (!e) return null;
  const rows = await sql<{ fbc: string | null; fbp: string | null; visitor_id: string | null; ip_address: string | null; user_agent: string | null }>(
    `SELECT fbc, fbp, visitor_id, ip_address, user_agent FROM enriquecimentos
      WHERE email = $1 AND atualizado_em >= now() - interval '24 hours' LIMIT 1`,
    [e],
  );
  const r = rows[0];
  if (!r) return null;
  return { fbc: r.fbc, fbp: r.fbp, visitorId: r.visitor_id, ip: r.ip_address, userAgent: r.user_agent };
}
