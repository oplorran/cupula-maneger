import { sql } from "./db";
import { hashSenha } from "./senha";

/**
 * Schema da Cupula Manager.
 *
 * Entidades (CS-001..CS-016):
 *  - funis            cada funil cadastrado (id, nome, projeto/site, base_url)
 *  - checkout_links   checkouts por funil/idioma/produto (CS-005/CS-006)
 *  - afiliados        afiliados (identidade interna + acesso, sem codigo de plataforma)
 *  - afiliado_dominios dominios do afiliado + funil + pixel/token cifrados (CS-008..CS-011)
 *  - dominios_sistema dominios do produtor (apontados via MCP da Cupula)
 *  - vendas           compras recebidas da Perfect Pay (idempotencia por pedido)
 *  - capi_event_logs  registro dos eventos enviados a Meta (CS-003)
 *  - capi_retentativas fila de reenvio quando a Meta falha (politica de retry)
 *  - webhook_logs     payload cru de cada webhook recebido (auditoria)
 *  - usuarios/sessoes autenticacao do painel (admin e afiliado)
 */

let pronto: Promise<void> | null = null;

async function semearAdmin() {
  const email = (process.env.ADMIN_EMAIL || "admin@cupula.local").trim().toLowerCase();
  const senha = process.env.ADMIN_SENHA || "";
  if (!email || !senha) return;
  const ja = await sql<{ id: number }>("SELECT id FROM usuarios WHERE papel = 'admin' LIMIT 1");
  if (ja.length) return;
  await sql(
    `INSERT INTO usuarios (email, senha_hash, papel, nome)
     VALUES ($1, $2, 'admin', 'Admin')
     ON CONFLICT (email) DO NOTHING`,
    [email, hashSenha(senha)],
  );
}

async function ligarAfiliadosUsuarios() {
  // Quem foi cadastrado antes do vínculo por usuário: casa pelo e-mail do
  // acesso. Idempotente e só onde ainda falta.
  await sql(
    `UPDATE afiliados a
        SET usuario_id = u.id
       FROM usuarios u
      WHERE u.email = a.email AND u.papel = 'afiliado' AND a.usuario_id IS NULL`,
  ).catch(() => []);
}

async function criar() {
  await sql(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id serial PRIMARY KEY,
      email text NOT NULL UNIQUE,
      senha_hash text NOT NULL,
      papel text NOT NULL CHECK (papel IN ('admin', 'afiliado')),
      codigo text UNIQUE,
      nome text,
      ativo boolean NOT NULL DEFAULT true,
      criado_em timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS sessoes (
      id text PRIMARY KEY,
      usuario_id integer NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      expira_em timestamptz NOT NULL,
      criado_em timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS sessoes_expira_idx ON sessoes (expira_em);

    CREATE TABLE IF NOT EXISTS funis (
      id text PRIMARY KEY,
      nome text NOT NULL,
      projeto text NOT NULL DEFAULT '',
      site_cupula text,
      base_url text NOT NULL DEFAULT '',
      ativo boolean NOT NULL DEFAULT true,
      ordem integer NOT NULL DEFAULT 0,
      criado_em timestamptz NOT NULL DEFAULT now(),
      atualizado_em timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS funis_ordem_idx ON funis (ordem, nome);

    -- Idiomas que o funil publicou. O gateway só serve idioma desta lista (com
    -- fallback en): um funil sem o idioma pedido devolvia checkout em en calado.
    ALTER TABLE funis ADD COLUMN IF NOT EXISTS idiomas text NOT NULL DEFAULT 'en';

    CREATE TABLE IF NOT EXISTS checkout_links (
      funil text NOT NULL,
      idioma text NOT NULL DEFAULT 'en',
      produto text NOT NULL,
      link text NOT NULL DEFAULT '',
      atualizado_em timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (funil, idioma, produto)
    );
    CREATE INDEX IF NOT EXISTS checkout_links_funil_idx ON checkout_links (funil);

    -- O afiliado NAO tem codigo de plataforma no cadastro: a PerfectPay emite
    -- um codigo por produto e so credita o daquele produto, entao o codigo e do
    -- checkout (tabela afiliado_codigos) e nao da pessoa. A coluna codigo aqui
    -- e so a identidade interna (AFF-0005), usada em link de entrada e no
    -- painel — por isso e nullable e gerada depois do id existir.
    CREATE TABLE IF NOT EXISTS afiliados (
      id serial PRIMARY KEY,
      nome text,
      email text NOT NULL UNIQUE,
      codigo text UNIQUE,
      codigo_perfectpay text,
      usuario_id integer REFERENCES usuarios(id) ON DELETE SET NULL,
      ativo boolean NOT NULL DEFAULT true,
      criado_em timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE afiliados ALTER COLUMN codigo DROP NOT NULL;
    ALTER TABLE afiliados ADD COLUMN IF NOT EXISTS usuario_id integer REFERENCES usuarios(id) ON DELETE SET NULL;
    CREATE INDEX IF NOT EXISTS afiliados_usuario_idx ON afiliados (usuario_id);

    CREATE TABLE IF NOT EXISTS afiliado_funis (
      id serial PRIMARY KEY,
      afiliado_id integer NOT NULL REFERENCES afiliados(id) ON DELETE CASCADE,
      funil text NOT NULL REFERENCES funis(id) ON DELETE CASCADE,
      liberado boolean NOT NULL DEFAULT true,
      criado_em timestamptz NOT NULL DEFAULT now(),
      UNIQUE (afiliado_id, funil)
    );
    CREATE INDEX IF NOT EXISTS afiliado_funis_afiliado_idx ON afiliado_funis (afiliado_id);
    CREATE INDEX IF NOT EXISTS afiliado_funis_funil_idx ON afiliado_funis (funil);

    CREATE TABLE IF NOT EXISTS afiliado_dominios (
      id serial PRIMARY KEY,
      afiliado_id integer NOT NULL REFERENCES afiliados(id) ON DELETE CASCADE,
      host text NOT NULL,
      funil text NOT NULL,
      status text NOT NULL DEFAULT 'pendente',
      cupula_id text,
      nameservers text,
      dns text,
      pixel_id text,
      pixel_token text,
      tiktok_pixel_id text,
      tiktok_token text,
      criado_em timestamptz NOT NULL DEFAULT now(),
      atualizado_em timestamptz NOT NULL DEFAULT now(),
      UNIQUE (host)
    );
    CREATE INDEX IF NOT EXISTS afiliado_dominios_afiliado_idx ON afiliado_dominios (afiliado_id);
    CREATE INDEX IF NOT EXISTS afiliado_dominios_host_idx ON afiliado_dominios (lower(host));

    -- Código de afiliado POR PRODUTO.
    --
    -- A PerfectPay emite um código por produto (front, up1, up2, ...) e o
    -- checkout dela só credita o código daquele produto. Ter UM código no
    -- cadastro do afiliado fazia o front e o upsell saírem com o mesmo código:
    -- a venda do upsell entrava como tráfego do produtor, sem erro visível.
    --
    -- Uma linha por (afiliado, funil, idioma, slot), com a plataforma de quem
    -- emitiu. slot vazio é o coringa do funil/idioma (código único, caso
    -- Paggins, que usa um código para a conta inteira). O codigo é único dentro
    -- da plataforma: o mesmo PPA não pertence a duas pessoas.
    -- O código se repete entre slots do MESMO afiliado (a Paggins usa um código
    -- para a conta inteira, e o upsell dela é o mesmo do front). Por isso não há
    -- índice único em (plataforma, codigo): a unicidade de dono é conferida no
    -- app, que barra código já usado por OUTRO afiliado.
    CREATE TABLE IF NOT EXISTS afiliado_codigos (
      id serial PRIMARY KEY,
      afiliado_id integer NOT NULL REFERENCES afiliados(id) ON DELETE CASCADE,
      funil text NOT NULL,
      idioma text NOT NULL DEFAULT 'en',
      slot text NOT NULL DEFAULT '',
      plataforma text NOT NULL,
      codigo text NOT NULL,
      criado_em timestamptz NOT NULL DEFAULT now(),
      UNIQUE (afiliado_id, funil, idioma, slot, plataforma)
    );
    CREATE INDEX IF NOT EXISTS afiliado_codigos_afiliado_idx ON afiliado_codigos (afiliado_id);
    CREATE INDEX IF NOT EXISTS afiliado_codigos_codigo_idx ON afiliado_codigos (codigo);

    CREATE TABLE IF NOT EXISTS dominios_sistema (
      id serial PRIMARY KEY,
      host text NOT NULL UNIQUE,
      status text NOT NULL DEFAULT 'pendente',
      cupula_id text,
      nameservers text,
      dns text,
      pixel_id text,
      pixel_token text,
      funil text,
      para_afiliados boolean NOT NULL DEFAULT false,
      criado_em timestamptz NOT NULL DEFAULT now(),
      atualizado_em timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS vendas (
      id serial PRIMARY KEY,
      pedido text NOT NULL UNIQUE,
      codigo text,
      email text,
      nome text,
      telefone text,
      produto text,
      valor numeric DEFAULT 0,
      comissao numeric DEFAULT 0,
      moeda text DEFAULT 'BRL',
      status text NOT NULL DEFAULT 'unknown',
      evento text,
      funil text,
      idioma text,
      url text,
      payload jsonb,
      criado_em timestamptz NOT NULL DEFAULT now(),
      atualizado_em timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS vendas_criado_idx ON vendas (criado_em DESC);
    CREATE INDEX IF NOT EXISTS vendas_status_idx ON vendas (status, criado_em DESC);
    CREATE INDEX IF NOT EXISTS vendas_email_idx ON vendas (lower(email));

    CREATE TABLE IF NOT EXISTS webhook_logs (
      id serial PRIMARY KEY,
      plataforma text NOT NULL,
      raw text,
      payload jsonb,
      headers jsonb,
      ip text,
      criado_em timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS webhook_logs_criado_idx ON webhook_logs (criado_em DESC);

    CREATE TABLE IF NOT EXISTS capi_event_logs (
      id serial PRIMARY KEY,
      event_name text,
      event_id text,
      content_name text,
      funnel text,
      funnel_language text,
      audiencia text,
      event_source_url text,
      pixel_id text,
      pixel_name text,
      fb_success boolean,
      fb_events_received integer,
      valor numeric,
      moeda text,
      fbc text,
      fbp text,
      ip_address text,
      email text,
      erro text,
      criado_em timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS capi_event_logs_criado_idx ON capi_event_logs (criado_em DESC);
    CREATE INDEX IF NOT EXISTS capi_event_logs_funnel_idx ON capi_event_logs (funnel, criado_em DESC);

    CREATE TABLE IF NOT EXISTS capi_retentativas (
      id serial PRIMARY KEY,
      event_name text NOT NULL,
      event_id text,
      payload jsonb NOT NULL,
      host text,
      tentativas integer NOT NULL DEFAULT 0,
      proxima_em timestamptz NOT NULL DEFAULT now(),
      ultimo_erro text,
      resolvido boolean NOT NULL DEFAULT false,
      criado_em timestamptz NOT NULL DEFAULT now(),
      atualizado_em timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS capi_retentativas_fila_idx ON capi_retentativas (resolvido, proxima_em);

    CREATE TABLE IF NOT EXISTS leads (
      id serial PRIMARY KEY,
      visitor_id text,
      name text,
      email text,
      phone text,
      country text,
      ip_address text,
      funil text,
      funnel_language text DEFAULT 'en',
      fbc text,
      fbp text,
      utm_source text,
      utm_medium text,
      utm_campaign text,
      utm_content text,
      utm_term text,
      criado_em timestamptz NOT NULL DEFAULT now(),
      atualizado_em timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS leads_email_idx ON leads (lower(email));
    CREATE INDEX IF NOT EXISTS leads_funil_idx ON leads (funil, criado_em DESC);

    CREATE TABLE IF NOT EXISTS funnel_events (
      id serial PRIMARY KEY,
      visitor_id text,
      event text,
      page text,
      page_url text,
      funil text,
      funnel_language text DEFAULT 'en',
      ip_address text,
      fbc text,
      fbp text,
      metadata jsonb DEFAULT '{}'::jsonb,
      criado_em timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS funnel_events_funil_idx ON funnel_events (funil, event, criado_em DESC);
    CREATE INDEX IF NOT EXISTS funnel_events_visitor_idx ON funnel_events (visitor_id, criado_em DESC);

    CREATE TABLE IF NOT EXISTS pixel_produtor (
      funil text NOT NULL,
      idioma text NOT NULL DEFAULT 'en',
      pixel_id text NOT NULL DEFAULT '',
      pixel_token text NOT NULL DEFAULT '',
      nome text,
      atualizado_em timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (funil, idioma)
    );
  `);

  await semearAdmin();
  await ligarAfiliadosUsuarios();

  // O cadastro não tem mais código de plataforma: quem veio antes ganha a
  // identidade interna (AFF-0005) se estiver vazio. `codigo_perfectpay` fica
  // só como legado de busca, e a migração abaixo copia os códigos para os
  // checkouts.
  // Código já existente NÃO é sobrescrito: é ele que está nos links já
  // divulgados pelo afiliado.
  await sql(
    `UPDATE afiliados SET codigo = 'AFF-' || lpad(id::text, 4, '0') WHERE COALESCE(codigo, '') = ''`,
  ).catch(() => []);

  // Leva o código legado do cadastro para `afiliado_codigos` como coringa. Fica
  // aqui (e não numa rota) porque depende do schema pronto e é idempotente.
  // Import dinâmico: `afiliado-codigos` importa este módulo de volta.
  try {
    const { migrarCodigosLegados } = await import("./afiliado-migracao");
    await migrarCodigosLegados();
  } catch (erro) {
    // Migração não pode impedir o painel de subir; o cadastro legado ainda vale.
    console.error("[schema] migracao de codigos falhou:", (erro as Error).message);
  }
}
export function garantirSchema() {
  if (!pronto) {
    pronto = criar().catch((erro) => {
      pronto = null;
      throw erro;
    });
  }
  return pronto;
}
