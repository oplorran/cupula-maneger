import { sql } from "./db";
import { garantirSchema } from "./schema";
import { hostDaUrl, hostEhAfiliado, normalizarHost } from "./pixel-resolver";

/**
 * Vínculo visitante -> domínio e resolução do domínio da venda (RN030-RN038).
 *
 * O afiliado pode ter vários domínios, cada um com seu pixel/token, e a venda
 * sai de qualquer um deles. O webhook da Perfect Pay não traz o domínio em
 * `metadata.url` (chega nulo), mas traz `metadata.sck` = `visitor_id` do lead.
 * Aqui o tracking amarra `visitor_id` ao host real da visita (`x-forwarded-host`
 * que o proxy do funil repassa) e o webhook resolve o domínio exato pela chave.
 *
 * Por que tabela própria e não `enriquecimentos`: aquela é chaveada por e-mail
 * (não existe no início da jornada), só lê janela de 24h e não guarda host.
 */

/** Retenção do vínculo (RN034): 30 dias, alinhada ao expurgo de `webhook_logs`. */
export const RETENCAO_VISITOR_DIAS = 30;

const VISITOR_ID_RE = /^[A-Za-z0-9_.\-]{6,128}$/;

/** Só formato plausível de `visitor_id` vira linha; lixo não envenena a tabela. */
export function visitorIdValido(bruto: string | null | undefined): string {
  const v = String(bruto || "").trim();
  return VISITOR_ID_RE.test(v) ? v : "";
}

/**
 * Amarra o visitante ao domínio da visita (RN030). Só grava se o host for um
 * domínio de afiliado ATIVO (a mesma condição que o pixel exige); o `funil` e o
 * `afiliado_id` vêm do próprio cadastro do domínio, nunca do corpo da chamada.
 *
 * O `status_no_vinculo` é gravado no momento da visita (RN033): se o domínio
 * estava ativo quando o lead navegou, a venda dias depois mantém o pixel dele
 * mesmo que o cadastro tenha virado pendente nesse meio-tempo.
 *
 * Devolve true quando gravou. Falha de banco é engolida pelo chamador (o
 * tracking não pode cair por causa do vínculo).
 */
export async function lembrarDominioDoVisitante(
  visitorIdBruto: string | null | undefined,
  hostBruto: string | null | undefined,
): Promise<boolean> {
  const visitorId = visitorIdValido(visitorIdBruto);
  const host = normalizarHost(String(hostBruto || ""));
  if (!visitorId || !host) return false;
  await garantirSchema();

  const dono = await sql<{ afiliado_id: number; funil: string; status: string }>(
    `SELECT afiliado_id, funil, status
       FROM afiliado_dominios
      WHERE lower(host) = $1 AND status = 'ativo' AND pixel_id IS NOT NULL
      LIMIT 1`,
    [host],
  );
  if (!dono[0]) return false;

  const status = dono[0].status || "ativo";
  // Primeiro vínculo é a origem do visitante (RN030): no conflito o original é
  // preservado, então o ON CONFLICT só atualiza o "visto por último". Um mesmo
  // visitor_id em dois hosts (link carregado entre domínios) mantém o primeiro
  // host, que é por onde o tráfego de fato entrou.
  await sql(
    `INSERT INTO visitor_dominios (visitor_id, host, afiliado_id, funil, status_no_vinculo)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (visitor_id) DO UPDATE SET
       atualizado_em = now()`,
    [visitorId, host, dono[0].afiliado_id, dono[0].funil, status],
  );
  return true;
}

export type DominioDoVisitante = {
  host: string;
  afiliadoId: number | null;
  funil: string;
  statusNoVinculo: string;
};

/**
 * Domínio amarrado ao visitante (RN031). NÃO revalida o status atual (RN033):
 * vale o status do momento da visita — o topo de campanha chegou no domínio
 * enquanto ele estava ativo. Só descarta se o domínio sumiu do cadastro.
 *
 * Fora da janela de retenção (RN034) ou sem vínculo devolve null, e o chamador
 * segue para URL/código (comportamento antigo).
 */
export async function dominioDoVisitante(visitorIdBruto: string | null | undefined): Promise<DominioDoVisitante | null> {
  const visitorId = visitorIdValido(visitorIdBruto);
  if (!visitorId) return null;
  await garantirSchema();
  const rows = await sql<{
    host: string;
    afiliado_id: number | null;
    funil: string | null;
    status_no_vinculo: string | null;
  }>(
    `SELECT host, afiliado_id, funil, status_no_vinculo
       FROM visitor_dominios
      WHERE visitor_id = $1
        AND criado_em >= now() - make_interval(days => $2)
      LIMIT 1`,
    [visitorId, RETENCAO_VISITOR_DIAS],
  );
  const r = rows[0];
  if (!r) return null;
  const host = normalizarHost(r.host || "");
  if (!host) return null;
  // O domínio precisa ainda existir (RN031: removido avança para a próxima
  // fonte) e ter pixel configurado; status fica o da visita.
  const existe = await sql<{ id: number }>(
    `SELECT id FROM afiliado_dominios WHERE lower(host) = $1 AND pixel_id IS NOT NULL LIMIT 1`,
    [host],
  ).catch(() => []);
  if (!existe[0]) return null;
  return {
    host,
    afiliadoId: r.afiliado_id ?? null,
    funil: String(r.funil || ""),
    statusNoVinculo: String(r.status_no_vinculo || "ativo"),
  };
}

export type OrigemHost = "sck" | "url" | "codigo" | "";

export type ResolucaoHost = {
  host: string;
  origem: OrigemHost;
  /** `sck` aponta para domínio de afiliado diferente do dono do `ref` (RN032). */
  conflito: boolean;
  afiliadoIdSck: number | null;
  statusNoVinculo: string;
};

/**
 * Dono de um código de afiliado (`afiliado_codigos`). Usado pela guarda de
 * conflito entre o `sck` e o `ref` (RN032).
 */
export async function donoDoCodigo(codigoBruto: string): Promise<number | null> {
  const c = String(codigoBruto || "").trim().toUpperCase();
  if (!c) return null;
  await garantirSchema();
  try {
    const r = await sql<{ afiliado_id: number }>(
      `SELECT afiliado_id FROM afiliado_codigos
        WHERE upper(codigo) = $1 AND plataforma = 'perfectpay'
        LIMIT 1`,
      [c],
    );
    return r[0]?.afiliado_id ?? null;
  } catch {
    return null;
  }
}

/** Host de URL só vale como origem se estiver cadastrado (RN031). */
async function hostCadastrado(hostBruto: string): Promise<string> {
  const host = normalizarHost(hostBruto);
  if (!host) return "";
  await garantirSchema();
  try {
    const r = await sql<{ host: string }>(
      `SELECT host FROM afiliado_dominios WHERE lower(host) = $1
       UNION ALL
       SELECT host FROM dominios_sistema WHERE lower(host) = $1
       LIMIT 1`,
      [host],
    );
    return r[0]?.host ? normalizarHost(r[0].host) : "";
  } catch {
    return "";
  }
}

/**
 * Resolve o domínio que decide funil/pixel da venda (RN031): `sck` > URL > código.
 *
 * - `sck` (visitor_id) resolve o domínio exato da visita (RN030). O status é o
 *   do momento da visita (RN033); domínio removido ou expirado avança.
 * - Sem `sck` resolvido, a URL (`metadata.url`) vale se o host for cadastrado.
 * - Sem URL cadastrada, o código do afiliado cai no `hostDoCodigo` legado
 *   (domínio mais antigo), preservando o comportamento anterior.
 * - Conflito `sck` x `ref` (RN032): o pixel/funil seguem o domínio real do
 *   `sck`; a comissão continua pelo `ref` (RN025). Só sinaliza `conflito`.
 */
export async function resolverHostDaVenda(entrada: {
  sck?: string | null;
  url?: string | null;
  codigo?: string | null;
}): Promise<ResolucaoHost> {
  const vazio: ResolucaoHost = { host: "", origem: "", conflito: false, afiliadoIdSck: null, statusNoVinculo: "" };

  const d = await dominioDoVisitante(entrada.sck).catch(() => null);
  if (d) {
    const donoRef = entrada.codigo ? await donoDoCodigo(entrada.codigo) : null;
    const conflito = Boolean(donoRef && d.afiliadoId && donoRef !== d.afiliadoId);
    return { host: d.host, origem: "sck", conflito, afiliadoIdSck: d.afiliadoId, statusNoVinculo: d.statusNoVinculo };
  }

  const daUrl = await hostCadastrado(hostDaUrl(entrada.url || ""));
  if (daUrl) {
    return { ...vazio, host: daUrl, origem: "url" };
  }

  if (entrada.codigo) {
    // Import tardio evita ciclo: pixel-resolver não conhece visitor-dominio.
    const { hostDoCodigo } = await import("./pixel-resolver");
    const doCodigo = await hostDoCodigo(entrada.codigo).catch(() => "");
    if (doCodigo) return { ...vazio, host: doCodigo, origem: "codigo" };
  }

  return vazio;
}

/** Expurgo dos vínculos fora da janela de retenção (RN034). */
export async function expurgarVisitorDominios(): Promise<number> {
  await garantirSchema();
  const rows = await sql<{ visitor_id: string }>(
    `DELETE FROM visitor_dominios
      WHERE atualizado_em < now() - make_interval(days => $1)
      RETURNING visitor_id`,
    [RETENCAO_VISITOR_DIAS],
  );
  return rows.length;
}

/** Reexport para o chamador conferir se um host é de afiliado. */
export { hostEhAfiliado };
