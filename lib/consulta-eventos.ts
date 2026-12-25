import { sql } from "./db";
import { rotuloAfiliado } from "./rotulo-afiliado";
import {
  classificarResultadoCapi,
  type ResultadoCapi,
} from "./resultado-capi";
import { garantirSchema } from "./schema";

export type EventoCapiLista = {
  id: number;
  event_name: string;
  event_id: string | null;
  content_name: string | null;
  funnel: string | null;
  funnel_language: string | null;
  audiencia: string | null;
  pixel_id: string | null;
  pixel_name: string | null;
  fb_success: boolean;
  fb_events_received: number | null;
  valor: string | null;
  moeda: string | null;
  email: string | null;
  erro: string | null;
  pedido: string | null;
  host: string | null;
  event_source_url: string | null;
  criado_em: string;
  afiliado_id: number | null;
  afiliado_nome: string | null;
  resultado: ResultadoCapi;
};

export type FiltroEventosCapi = {
  q?: string;
  event?: string;
  resultado?: string;
  funil?: string;
  pedido?: string;
  limite: number;
};

type LinhaEvento = {
  id: number;
  event_name: string;
  event_id: string | null;
  content_name: string | null;
  funnel: string | null;
  funnel_language: string | null;
  audiencia: string | null;
  pixel_id: string | null;
  pixel_name: string | null;
  fb_success: boolean;
  fb_events_received: number | null;
  valor: string | null;
  moeda: string | null;
  email: string | null;
  erro: string | null;
  pedido: string | null;
  host: string | null;
  event_source_url: string | null;
  criado_em: string;
  afiliado_id: number | null;
  afiliado_nome_bruto: string | null;
  afiliado_email: string | null;
  tinha_pixel: boolean;
  tem_funil: boolean;
  tem_checkout: boolean;
  resultado: ResultadoCapi;
};

const SQL_BASE = `
WITH logs AS (
  SELECT l.*,
         COALESCE(
           NULLIF(btrim(l.pedido), ''),
           CASE WHEN l.event_name = 'Purchase' THEN NULLIF(btrim(l.event_id), '') END
         ) AS pedido_chave
    FROM capi_event_logs l
),
base AS (
  SELECT
    l.id,
    l.event_name,
    l.event_id,
    l.content_name,
    l.funnel,
    l.funnel_language,
    l.audiencia,
    l.pixel_id,
    l.pixel_name,
    l.fb_success,
    l.fb_events_received,
    l.valor,
    l.moeda,
    l.email,
    l.erro,
    COALESCE(NULLIF(btrim(l.pedido), ''), l.pedido_chave) AS pedido,
    l.host,
    l.event_source_url,
    l.criado_em,
    COALESCE(aff_venda.id, aff_host.id) AS afiliado_id,
    COALESCE(aff_venda.nome, aff_host.nome) AS afiliado_nome_bruto,
    COALESCE(aff_venda.email, aff_host.email) AS afiliado_email,
    (
      EXISTS (
        SELECT 1
          FROM pixel_produto pp
         WHERE pp.afiliado_id = COALESCE(aff_venda.id, aff_host.id)
           AND pp.pixel_id <> ''
           AND pp.pixel_token <> ''
           AND pp.criado_em <= l.criado_em
           AND (
             (l.event_name = 'Purchase' AND v.product_code IS NOT NULL AND upper(pp.product_code) = upper(v.product_code))
             OR (
               l.event_name <> 'Purchase'
               AND COALESCE(l.event_source_url, '') ~* '[?&](aff|ref)='
               AND EXISTS (
                 SELECT 1 FROM checkout_links ck
                  WHERE ck.funil = lower(COALESCE(NULLIF(l.funnel, ''), aff_host.funil, ''))
                    AND upper(COALESCE(ck.product_code, '')) = upper(pp.product_code)
               )
             )
           )
      )
      OR EXISTS (
        SELECT 1
          FROM afiliado_dominios d
         WHERE d.afiliado_id = COALESCE(aff_venda.id, aff_host.id)
           AND COALESCE(d.pixel_id, '') <> ''
           AND COALESCE(d.pixel_token, '') <> ''
           AND d.criado_em <= l.criado_em
           AND (
             (
               l.event_name <> 'Purchase'
               AND l.host IS NOT NULL
               AND lower(d.host) = lower(l.host)
             )
             OR (
               l.event_name = 'Purchase'
               AND d.funil = COALESCE(
                 (SELECT ck.funil FROM checkout_links ck
                   WHERE v.product_code IS NOT NULL
                     AND upper(COALESCE(ck.product_code, '')) = upper(v.product_code)
                   LIMIT 1),
                 (SELECT f.id FROM funis f WHERE f.id = lower(l.funnel) LIMIT 1)
               )
             )
           )
      )
    ) AS tinha_pixel,
    (
      EXISTS (SELECT 1 FROM funis f WHERE f.id = lower(COALESCE(l.funnel, '')))
      OR aff_host.id IS NOT NULL
      OR (
        v.product_code IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM checkout_links ck
           WHERE upper(COALESCE(ck.product_code, '')) = upper(v.product_code)
        )
      )
    ) AS tem_funil,
    (
      CASE
        WHEN l.event_name = 'Purchase' THEN
          v.product_code IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM checkout_links ck
             WHERE upper(COALESCE(ck.product_code, '')) = upper(v.product_code)
          )
        WHEN l.event_name IN ('InitiateCheckout', 'AddToCart') THEN
          EXISTS (
            SELECT 1 FROM checkout_links ck
             WHERE ck.funil = lower(COALESCE(
               (SELECT f.id FROM funis f WHERE f.id = lower(l.funnel) LIMIT 1),
               aff_host.funil,
               ''
             ))
          )
        ELSE true
      END
    ) AS tem_checkout
  FROM logs l
  LEFT JOIN vendas v
    ON l.event_name = 'Purchase'
   AND v.pedido = l.pedido_chave
  LEFT JOIN LATERAL (
    SELECT a.id, a.nome, a.email
      FROM afiliado_codigo_dono d
      JOIN afiliados a ON a.id = d.afiliado_id
     WHERE v.codigo IS NOT NULL
       AND d.plataforma = 'perfectpay'
       AND d.codigo = upper(v.codigo)
     LIMIT 1
  ) aff_venda ON true
  LEFT JOIN LATERAL (
    SELECT a.id, a.nome, a.email, d.funil
      FROM afiliado_dominios d
      JOIN afiliados a ON a.id = d.afiliado_id
     WHERE l.host IS NOT NULL
       AND lower(d.host) = lower(l.host)
     LIMIT 1
  ) aff_host ON l.event_name <> 'Purchase'
),
classificado AS (
  SELECT
    base.*,
    CASE
      WHEN fb_success THEN 'aceito'
      WHEN afiliado_id IS NULL AND (
        pixel_id = '1234567890123456'
        OR lower(COALESCE(pixel_name, '')) = 'qa'
      ) THEN 'pixel_qa'
      WHEN afiliado_id IS NULL THEN 'direto'
      WHEN NOT tinha_pixel THEN 'afiliado_sem_pixel'
      WHEN NOT tem_funil OR NOT tem_checkout THEN 'sem_dados'
      ELSE 'falha'
    END AS resultado
  FROM base
)
`;

function resultadoDaLinha(linha: LinhaEvento): ResultadoCapi {
  return classificarResultadoCapi({
    fb_success: Boolean(linha.fb_success),
    pixel_id: linha.pixel_id,
    pixel_name: linha.pixel_name,
    afiliado_id: linha.afiliado_id,
    tinha_pixel: Boolean(linha.tinha_pixel),
    tem_funil: Boolean(linha.tem_funil),
    tem_checkout: Boolean(linha.tem_checkout),
  });
}

export async function listarEventosCapi(filtro: FiltroEventosCapi): Promise<EventoCapiLista[]> {
  await garantirSchema();
  const where: string[] = [];
  const params: unknown[] = [];
  const funil = String(filtro.funil || "").trim().toLowerCase();
  const event = String(filtro.event || "").trim();
  const pedido = String(filtro.pedido || "").trim();
  const q = String(filtro.q || "").trim().slice(0, 120);
  const resultado = String(filtro.resultado || "").trim();

  if (funil) {
    params.push(funil);
    where.push(`lower(funnel) = $${params.length}`);
  }
  if (event) {
    params.push(event);
    where.push(`event_name = $${params.length}`);
  }
  if (pedido) {
    params.push(pedido);
    where.push(`pedido = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    where.push(`(
      event_name ILIKE $${params.length}
      OR funnel ILIKE $${params.length}
      OR event_id ILIKE $${params.length}
      OR email ILIKE $${params.length}
      OR content_name ILIKE $${params.length}
      OR pixel_id ILIKE $${params.length}
      OR pedido ILIKE $${params.length}
      OR host ILIKE $${params.length}
      OR event_source_url ILIKE $${params.length}
      OR afiliado_nome_bruto ILIKE $${params.length}
      OR afiliado_email ILIKE $${params.length}
    )`);
  }
  if (resultado === "ok") where.push(`resultado = 'aceito'`);
  else if (
    resultado === "falha" ||
    resultado === "afiliado_sem_pixel" ||
    resultado === "direto" ||
    resultado === "pixel_qa" ||
    resultado === "sem_dados"
  ) {
    params.push(resultado);
    where.push(`resultado = $${params.length}`);
  }

  const clausula = where.length ? `WHERE ${where.join(" AND ")}` : "";
  params.push(filtro.limite);

  const rows = await sql<LinhaEvento>(
    `${SQL_BASE}
     SELECT *
       FROM classificado
       ${clausula}
      ORDER BY criado_em DESC
      LIMIT $${params.length}`,
    params,
  );

  return rows.map((linha) => {
    const resultadoLinha = resultadoDaLinha(linha);
    const nome = linha.afiliado_id
      ? rotuloAfiliado(linha.afiliado_nome_bruto, linha.afiliado_email)
      : null;
    return {
      id: linha.id,
      event_name: linha.event_name,
      event_id: linha.event_id,
      content_name: linha.content_name,
      funnel: linha.funnel,
      funnel_language: linha.funnel_language,
      audiencia: linha.audiencia,
      pixel_id: linha.pixel_id,
      pixel_name: linha.pixel_name,
      fb_success: Boolean(linha.fb_success),
      fb_events_received: linha.fb_events_received,
      valor: linha.valor,
      moeda: linha.moeda,
      email: linha.email,
      erro: linha.erro,
      pedido: linha.pedido,
      host: linha.host,
      event_source_url: linha.event_source_url,
      criado_em: linha.criado_em,
      afiliado_id: linha.afiliado_id,
      afiliado_nome: linha.afiliado_id ? nome || "sem cadastro" : "direto",
      resultado: linha.resultado || resultadoLinha,
    } satisfies EventoCapiLista;
  });
}
