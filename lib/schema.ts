import { conexao, sql } from "./db";
import { hashSenha } from "./senha";

/**
 * Schema da Cupula Manager.
 *
 * Entidades (CS-001..CS-016):
 *  - funis            cada funil cadastrado (id, nome, projeto/site, base_url)
 *  - funil_paginas    páginas de venda do funil (caminho = data-pagina do HTML)
 *  - checkout_links   checkouts por funil/idioma/produto/página (CS-005/CS-006)
 *  - afiliados        afiliados (identidade interna + acesso, sem codigo de plataforma)
 *  - afiliado_dominios dominios do afiliado + funil + pixel/token cifrados (CS-008..CS-011)
 *  - dominios_sistema dominios do produtor (apontados via MCP da Cupula)
 *  - vendas           compras recebidas da Perfect Pay (idempotencia por pedido)
 *  - capi_event_logs  registro dos eventos enviados a Meta (CS-003)
 *  - capi_retentativas fila de reenvio quando a Meta falha (politica de retry)
 *  - webhook_logs     payload cru de cada webhook recebido (auditoria)
 *  - usuarios/sessoes autenticacao do painel (admin e afiliado)
 *  - marcos/desafios  catálogo de conquistas (emblema, valor em comissão)
 */

let pronto: Promise<void> | null = null;

async function semearAdmin(q: typeof sql) {
  const email = (process.env.ADMIN_EMAIL || "admin@cupula.local").trim().toLowerCase();
  const senha = process.env.ADMIN_SENHA || "";
  if (!email || !senha) return;
  const ja = await q<{ id: number }>("SELECT id FROM usuarios WHERE papel = 'admin' LIMIT 1");
  if (ja.length) return;
  await q(
    `INSERT INTO usuarios (email, senha_hash, papel, nome)
     VALUES ($1, $2, 'admin', 'Admin')
     ON CONFLICT (email) DO NOTHING`,
    [email, hashSenha(senha)],
  );
}

async function ligarAfiliadosUsuarios(q: typeof sql) {
  // Quem foi cadastrado antes do vínculo por usuário: casa pelo e-mail do
  // acesso. Idempotente e só onde ainda falta.
  await q(
    `UPDATE afiliados a
        SET usuario_id = u.id
       FROM usuarios u
      WHERE u.email = a.email AND u.papel = 'afiliado' AND a.usuario_id IS NULL`,
  ).catch(() => []);
}

async function criar() {
  // Lock e transação na MESMA conexão.
  //
  // Antes: `SELECT pg_advisory_lock` e `BEGIN` iam por `sql()`, que pega uma
  // conexão qualquer do pool a cada chamada. O lock (da sessão) ficava numa
  // conexão e o `unlock` podia cair em outra, que não era dona dele; o `BEGIN`
  // abria transação numa terceira, e cada `sql()` seguinte podia escrever fora
  // dela. Resultado: o lock não serializava nada de fato e o ROLLBACK não
  // desfazia as DDLs — o schema parcial que a transação deveria evitar.
  await conexao(async (q) => {
    // Lock de SESSÃO (não transacional) mantido por toda a operação.
    //
    // Dois detalhes custaram caro aqui:
    //  1. `pg_advisory_lock` precisa estar na mesma SESSÃO do resto — por isso
    //     a conexão emprestada. Fora de transação explícita o Postgres abre
    //     transação implícita e a fecha no fim do statement, então
    //     `pg_advisory_xact_lock` morreria junto e não serializaria nada. Lock
    //     de sessão não tem esse problema e sai no `finally` abaixo.
    //  2. O lock cobre também `semearDados`, e a semeadura entra na MESMA
    //     transação do DDL. Antes ela rodava após o COMMIT: o DDL commitado
    //     destravava as outras instâncias, que tocavam tabelas enquanto esta
    //     ainda escrevia dados — relation lock cruzado, deadlock.
    await q(`SELECT pg_advisory_lock($1)`, [TRAVA_SCHEMA]);
    try {
      await q("BEGIN");
      try {
        await corpoDoSchema(q);
        await semearDados(q);
        await q("COMMIT");
      } catch (erro) {
        await q("ROLLBACK").catch(() => {});
        throw erro;
      }
    } finally {
      // Na mesma conexão do lock, senão o unlock cai em outra sessão que não é
      // dona dele e o lock fica preso até o processo morrer.
      await q(`SELECT pg_advisory_unlock($1)`, [TRAVA_SCHEMA]).catch(() => {});
    }
  });
}

async function corpoDoSchema(q: typeof sql) {
  await q(`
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
    -- Código do produto na plataforma (PerfectPay product.code). É o que
    -- amarra o slot da página ao pixel_produto do afiliado.
    ALTER TABLE checkout_links ADD COLUMN IF NOT EXISTS product_code text;
    -- Página do funil em que este checkout entra (cta.html, upsell/up1).
    -- Sem ela a página não sabe quais links buscar: o front pode ter dois.
    ALTER TABLE checkout_links ADD COLUMN IF NOT EXISTS pagina text NOT NULL DEFAULT '';
    CREATE INDEX IF NOT EXISTS checkout_links_pagina_idx ON checkout_links (funil, idioma, pagina);
    UPDATE checkout_links SET pagina = CASE
      WHEN produto ~ '^up[1-9]$' THEN 'upsell/' || produto
      WHEN produto ~ '^cu[1-9]$' THEN 'upsell/up' || substring(produto from '[0-9]+')
      WHEN funil = 'insta' AND produto IN ('front','basic','basico','completo','complete') THEN 'cta.html'
      ELSE 'index.html'
    END
    WHERE pagina IS NULL OR pagina = '';
    UPDATE checkout_links SET pagina = 'upsell/up' || substring(produto from '[0-9]+')
     WHERE produto ~ '^cu[1-9]$'
       AND (pagina IS NULL OR pagina = '' OR pagina = 'index.html');

    -- Catálogo de páginas: o checkout escolhe uma linha daqui. O caminho é o
    -- mesmo que o HTML declara em data-pagina, sem o idioma.
    CREATE TABLE IF NOT EXISTS funil_paginas (
      funil text NOT NULL REFERENCES funis(id) ON DELETE CASCADE,
      caminho text NOT NULL,
      nome text NOT NULL DEFAULT '',
      ordem integer NOT NULL DEFAULT 0,
      criado_em timestamptz NOT NULL DEFAULT now(),
      atualizado_em timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (funil, caminho)
    );
    CREATE INDEX IF NOT EXISTS funil_paginas_funil_ordem_idx ON funil_paginas (funil, ordem, caminho);

    INSERT INTO funil_paginas (funil, caminho, nome, ordem)
    SELECT DISTINCT c.funil, c.pagina,
           CASE c.pagina
             WHEN 'cta.html' THEN 'Front CTA'
             WHEN 'index.html' THEN 'Front'
             ELSE c.pagina
           END,
           CASE
             WHEN c.pagina IN ('cta.html', 'index.html') THEN 10
             WHEN c.pagina ~ '^upsell/up[1-9]$' THEN 20 + substring(c.pagina from 'up([1-9])')::int
             ELSE 50
           END
      FROM checkout_links c
     WHERE c.pagina <> ''
       AND EXISTS (SELECT 1 FROM funis f WHERE f.id = c.funil)
    ON CONFLICT (funil, caminho) DO NOTHING;

    INSERT INTO funil_paginas (funil, caminho, nome, ordem)
    SELECT 'insta', v.caminho, v.nome, v.ordem
      FROM (VALUES
        ('cta.html', 'Front CTA', 10),
        ('upsell/up1', 'Upsell 1', 21),
        ('upsell/up2', 'Upsell 2', 22),
        ('upsell/up3', 'Upsell 3', 23),
        ('upsell/up4', 'Upsell 4', 24),
        ('upsell/up5', 'Upsell 5', 25),
        ('upsell/up6', 'Upsell 6', 26),
        ('upsell/up7', 'Upsell 7', 27)
      ) AS v(caminho, nome, ordem)
     WHERE EXISTS (SELECT 1 FROM funis WHERE id = 'insta')
    ON CONFLICT (funil, caminho) DO NOTHING;

    UPDATE funil_paginas SET nome = CASE caminho
      WHEN 'cta.html' THEN 'Front CTA'
      WHEN 'index.html' THEN 'Front'
      WHEN 'upsell/up1' THEN 'Upsell 1'
      WHEN 'upsell/up2' THEN 'Upsell 2'
      WHEN 'upsell/up3' THEN 'Upsell 3'
      WHEN 'upsell/up4' THEN 'Upsell 4'
      WHEN 'upsell/up5' THEN 'Upsell 5'
      WHEN 'upsell/up6' THEN 'Upsell 6'
      WHEN 'upsell/up7' THEN 'Upsell 7'
      ELSE nome
    END
    WHERE nome = '' OR nome = caminho;

    ALTER TABLE checkout_links DROP CONSTRAINT IF EXISTS checkout_links_pagina_fk;
    DO $fkpag$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'checkout_links_pagina_fk' AND connamespace = current_schema()::regnamespace) THEN
        ALTER TABLE checkout_links
          ADD CONSTRAINT checkout_links_pagina_fk
          FOREIGN KEY (funil, pagina) REFERENCES funil_paginas(funil, caminho)
          ON DELETE CASCADE ON UPDATE CASCADE NOT VALID;
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM checkout_links c
         WHERE c.pagina <> ''
           AND NOT EXISTS (
             SELECT 1 FROM funil_paginas p WHERE p.funil = c.funil AND p.caminho = c.pagina
           )
      ) THEN
        ALTER TABLE checkout_links VALIDATE CONSTRAINT checkout_links_pagina_fk;
      END IF;
    END $fkpag$;

    -- Checkout órfão de funil apagado sumia do painel e seguia sendo servido
    -- pelo gateway. NOT VALID porque já existe legado órfão: passa a valer para
    -- tudo daqui para frente sem derrubar o boot por causa do que já estava lá.
    ALTER TABLE checkout_links DROP CONSTRAINT IF EXISTS checkout_links_funil_fk;
    DO $fk$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'checkout_links_funil_fk' AND connamespace = current_schema()::regnamespace) THEN
        ALTER TABLE checkout_links
          ADD CONSTRAINT checkout_links_funil_fk FOREIGN KEY (funil) REFERENCES funis(id) ON DELETE CASCADE NOT VALID;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM checkout_links c WHERE NOT EXISTS (SELECT 1 FROM funis f WHERE f.id = c.funil)) THEN
        ALTER TABLE checkout_links VALIDATE CONSTRAINT checkout_links_funil_fk;
      END IF;
    END $fk$;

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
      atualizado_em timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS afiliado_dominios_afiliado_idx ON afiliado_dominios (afiliado_id);
    CREATE INDEX IF NOT EXISTS afiliado_dominios_host_idx ON afiliado_dominios (lower(host));
    -- A checagem no app é com host normalizado (minúsculo), mas o UNIQUE era
    -- case-sensitive: Loja.x.com e loja.x.com passavam pela checagem e
    -- gravavam duas linhas para o mesmo domínio.
    CREATE UNIQUE INDEX IF NOT EXISTS afiliado_dominios_host_unico ON afiliado_dominios (lower(host));
    -- Domínio do afiliado aponta para um funil. Sem FK, apagar o funil deixava
    -- o domínio publicado servindo um funil que não existe mais, em silêncio.
    -- SET NULL: o registro do domínio sobrevive para o afiliado reaproveitar.
    -- Isso exige a coluna anulável (o funil pode sumir debaixo dela).
    --
    -- NOT VALID só na criação: a linha antiga não bloqueia a subida do
    -- schema. Logo abaixo a constraint é validada, e a validação pula quando o
    -- banco tem órfão legado (senão o boot falharia para sempre).
    ALTER TABLE afiliado_dominios ALTER COLUMN funil DROP NOT NULL;
    DO $fk$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'afiliado_dominios_funil_fk' AND connamespace = current_schema()::regnamespace) THEN
        ALTER TABLE afiliado_dominios
          ADD CONSTRAINT afiliado_dominios_funil_fk FOREIGN KEY (funil) REFERENCES funis(id) ON DELETE SET NULL NOT VALID;
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM afiliado_dominios d
         WHERE d.funil IS NOT NULL AND NOT EXISTS (SELECT 1 FROM funis f WHERE f.id = d.funil)
      ) THEN
        ALTER TABLE afiliado_dominios VALIDATE CONSTRAINT afiliado_dominios_funil_fk;
      END IF;
    END $fk$;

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
    -- para a conta inteira, e o upsell dela é o mesmo do front). Por isso o
    -- índice único de dono abaixo é parcial: um código por plataforma por
    -- afiliado, independente de quantos slots o usem.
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
    -- Código de produto sem o funil existindo é código pendurado: o painel
    -- mostra a linha e ela não casa com nenhum checkout.
    ALTER TABLE afiliado_codigos DROP CONSTRAINT IF EXISTS afiliado_codigos_funil_fk;
    DO $fk$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'afiliado_codigos_funil_fk' AND connamespace = current_schema()::regnamespace) THEN
        ALTER TABLE afiliado_codigos
          ADD CONSTRAINT afiliado_codigos_funil_fk FOREIGN KEY (funil) REFERENCES funis(id) ON DELETE CASCADE NOT VALID;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM afiliado_codigos c WHERE NOT EXISTS (SELECT 1 FROM funis f WHERE f.id = c.funil)) THEN
        ALTER TABLE afiliado_codigos VALIDATE CONSTRAINT afiliado_codigos_funil_fk;
      END IF;
    END $fk$;

    -- Dono do código, garantido pelo banco.
    --
    -- A unicidade de dono era conferida só no app, e em DOIS lugares com regras
    -- diferentes. O código PODE repetir entre slots do mesmo afiliado (a
    -- Paggins usa um código para a conta toda e o upsell dela repete o do
    -- front), então não cabe índice único na própria tabela.
    -- O registro abaixo tem uma linha por (plataforma, código) com o dono: a
    -- chave primária é o que serializa duas gravações concorrentes.
    CREATE TABLE IF NOT EXISTS afiliado_codigo_dono (
      plataforma text NOT NULL,
      codigo text NOT NULL,
      afiliado_id integer NOT NULL REFERENCES afiliados(id) ON DELETE CASCADE,
      PRIMARY KEY (plataforma, codigo)
    );
    CREATE INDEX IF NOT EXISTS afiliado_codigo_dono_afiliado_idx ON afiliado_codigo_dono (afiliado_id);

    CREATE OR REPLACE FUNCTION afiliado_codigo_dono_marcar() RETURNS trigger AS $fn$
    DECLARE
      chave text;
    BEGIN
      chave := upper(NEW.codigo);
      IF NEW.slot <> '' THEN
        INSERT INTO afiliado_codigo_dono (plataforma, codigo, afiliado_id)
        VALUES (NEW.plataforma, chave, NEW.afiliado_id)
        ON CONFLICT (plataforma, codigo) DO UPDATE
          SET afiliado_id = EXCLUDED.afiliado_id
          WHERE afiliado_codigo_dono.afiliado_id = EXCLUDED.afiliado_id;
        IF EXISTS (
          SELECT 1 FROM afiliado_codigo_dono d
           WHERE d.plataforma = NEW.plataforma AND d.codigo = chave
             AND d.afiliado_id <> NEW.afiliado_id
        ) THEN
          RAISE EXCEPTION 'afiliado_codigos_dono: codigo % ja pertence a outro afiliado', NEW.codigo
            USING ERRCODE = '23505';
        END IF;
      END IF;
      RETURN NEW;
    END;
    $fn$ LANGUAGE plpgsql;

    CREATE OR REPLACE FUNCTION afiliado_codigo_dono_soltar() RETURNS trigger AS $fn$
    BEGIN
      IF OLD.slot <> '' AND NOT EXISTS (
        SELECT 1 FROM afiliado_codigos c
         WHERE c.id <> OLD.id
           AND c.afiliado_id = OLD.afiliado_id
           AND c.plataforma = OLD.plataforma
           AND upper(c.codigo) = upper(OLD.codigo)
           AND c.slot <> ''
      ) THEN
        DELETE FROM afiliado_codigo_dono d
         WHERE d.plataforma = OLD.plataforma AND d.codigo = upper(OLD.codigo)
           AND d.afiliado_id = OLD.afiliado_id;
      END IF;
      RETURN OLD;
    END;
    $fn$ LANGUAGE plpgsql;

    DROP TRIGGER IF EXISTS afiliado_codigos_dono_marca ON afiliado_codigos;
    CREATE TRIGGER afiliado_codigos_dono_marca
      BEFORE INSERT OR UPDATE OF codigo, plataforma, afiliado_id, slot ON afiliado_codigos
      FOR EACH ROW EXECUTE FUNCTION afiliado_codigo_dono_marcar();

    DROP TRIGGER IF EXISTS afiliado_codigos_dono_solta ON afiliado_codigos;
    CREATE TRIGGER afiliado_codigos_dono_solta
      AFTER DELETE ON afiliado_codigos
      FOR EACH ROW EXECUTE FUNCTION afiliado_codigo_dono_soltar();

    -- Troca de código também solta o antigo, senão o dono fica marcado para
    -- sempre e a pessoa não consegue reusar o próprio código depois.
    DROP TRIGGER IF EXISTS afiliado_codigos_dono_troca ON afiliado_codigos;
    CREATE TRIGGER afiliado_codigos_dono_troca
      AFTER UPDATE OF codigo, plataforma, slot ON afiliado_codigos
      FOR EACH ROW
      WHEN (OLD.slot <> '' AND (OLD.codigo <> NEW.codigo OR OLD.plataforma <> NEW.plataforma))
      EXECUTE FUNCTION afiliado_codigo_dono_soltar();

    -- Reedifica o registro com o que já existe. Idempotente: o ON CONFLICT
    -- mantém o dono atual e só falha se houver código com dois donos.
    INSERT INTO afiliado_codigo_dono (plataforma, codigo, afiliado_id)
    SELECT DISTINCT plataforma, upper(codigo), afiliado_id
      FROM afiliado_codigos WHERE slot <> ''
    ON CONFLICT (plataforma, codigo) DO NOTHING;

    CREATE TABLE IF NOT EXISTS dominios_sistema (
      id serial PRIMARY KEY,
      host text NOT NULL UNIQUE,
      status text NOT NULL DEFAULT 'pendente',
      cupula_id text,
      nameservers text,
      dns text,
      pixel_id text,
      pixel_token text,
      tiktok_pixel_id text,
      tiktok_token text,
      funil text,
      para_afiliados boolean NOT NULL DEFAULT false,
      criado_em timestamptz NOT NULL DEFAULT now(),
      atualizado_em timestamptz NOT NULL DEFAULT now()
    );
    -- Domínio do produtor também aponta para funil. SET NULL preserva o DNS
    -- já publicado enquanto o admin reatribui, em vez de deixar órfão calado.
    ALTER TABLE dominios_sistema DROP CONSTRAINT IF EXISTS dominios_sistema_funil_fk;
    DO $fk$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'dominios_sistema_funil_fk' AND connamespace = current_schema()::regnamespace) THEN
        ALTER TABLE dominios_sistema
          ADD CONSTRAINT dominios_sistema_funil_fk FOREIGN KEY (funil) REFERENCES funis(id) ON DELETE SET NULL NOT VALID;
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM dominios_sistema d
         WHERE d.funil IS NOT NULL AND NOT EXISTS (SELECT 1 FROM funis f WHERE f.id = d.funil)
      ) THEN
        ALTER TABLE dominios_sistema VALIDATE CONSTRAINT dominios_sistema_funil_fk;
      END IF;
    END $fk$;
    ALTER TABLE dominios_sistema ADD COLUMN IF NOT EXISTS tiktok_pixel_id text;
    ALTER TABLE dominios_sistema ADD COLUMN IF NOT EXISTS tiktok_token text;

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
      assinatura text,
      criado_em timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS webhook_logs_criado_idx ON webhook_logs (criado_em DESC);
    -- Coluna posterior a primeira versao; ADD COLUMN mantem a migracao idempotente.
    ALTER TABLE webhook_logs ADD COLUMN IF NOT EXISTS assinatura text;
    -- Motivo da recusa (403:invalid_token), nulo quando a entrega foi aceita.
    -- Sem isso a recusa era invisível: acontece antes da inserção de auditoria.
    ALTER TABLE webhook_logs ADD COLUMN IF NOT EXISTS recusa text;
    -- Assinatura HMAC do corpo identifica a reentrega exata. O índice é parcial
    -- porque sem HMAC configurado a coluna é nula e todas as linhas ficariam em
    -- conflito entre si (só o primeiro webhook seria registrado).
    CREATE UNIQUE INDEX IF NOT EXISTS webhook_logs_assinatura_unica
      ON webhook_logs (assinatura) WHERE assinatura IS NOT NULL;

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
      pedido text,
      criado_em timestamptz NOT NULL DEFAULT now()
    );
    -- Coluna posterior a primeira versao: o log nasceu solto e so agora amarra
    -- na venda. ADD COLUMN IF NOT EXISTS mantem a migracao idempotente.
    ALTER TABLE capi_event_logs ADD COLUMN IF NOT EXISTS pedido text;
    -- Host cujo pixel recebeu o evento (RN036): prova qual domínio amarrou a
    -- venda, para comparar com vendas.host_pixel e investigar divergência.
    ALTER TABLE capi_event_logs ADD COLUMN IF NOT EXISTS host text;
    CREATE INDEX IF NOT EXISTS capi_event_logs_criado_idx ON capi_event_logs (criado_em DESC);
    CREATE INDEX IF NOT EXISTS capi_event_logs_funnel_idx ON capi_event_logs (funnel, criado_em DESC);
    CREATE INDEX IF NOT EXISTS capi_event_logs_pedido_idx ON capi_event_logs (pedido, criado_em DESC) WHERE pedido IS NOT NULL;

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

    -- Enriquecimento do comprador vindo do navegador (fbc/fbp/IP), chaveado pelo
    -- e-mail. Existe como tabela propria porque o upsell roda DEPOIS do checkout
    -- mas ANTES do webhook da Perfect Pay: quando o webhook chega a venda nem
    -- existe, entao gravar so na venda perderia o dado. O e-mail e a cola
    -- (o comprador digitou no checkout), por isso e a chave.
    CREATE TABLE IF NOT EXISTS enriquecimentos (
      email text PRIMARY KEY,
      fbc text,
      fbp text,
      visitor_id text,
      ip_address text,
      user_agent text,
      criado_em timestamptz NOT NULL DEFAULT now(),
      atualizado_em timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS enriquecimentos_atualizado_idx ON enriquecimentos (atualizado_em DESC);

    -- fbc/fbp na venda: o webhook quase nunca os recebe no metadata e sem eles o
    -- Purchase perde correspondencia. Preenchidos pelo enriquecimento acima.
    ALTER TABLE vendas ADD COLUMN IF NOT EXISTS fbc text;
    ALTER TABLE vendas ADD COLUMN IF NOT EXISTS fbp text;
    -- Origem do domínio que decidiu o pixel do Purchase (RN031/RN036): host
    -- efetivo, por qual fonte foi resolvido e o sck recebido. host_pixel é o
    -- que o CAPI usa e o que o reenvio/retentativa reutiliza (RN035).
    ALTER TABLE vendas ADD COLUMN IF NOT EXISTS host_pixel text;
    ALTER TABLE vendas ADD COLUMN IF NOT EXISTS host_origem text;
    ALTER TABLE vendas ADD COLUMN IF NOT EXISTS sck text;

    -- Vínculo visitante -> domínio (RN030). O checkout da Perfect Pay manda o
    -- visitor_id no metadata.sck; o tracking do funil manda o host real em
    -- x-forwarded-host. Guardar o vínculo aqui é o que permite resolver o
    -- pixel do domínio EXATO que originou a venda quando o afiliado tem mais
    -- de um domínio (antes o código caía sempre no domínio mais antigo).
    -- Chaveada por visitor_id: o lookup do webhook é 1 linha por PK.
    -- Não usa enriquecimentos porque aquela tabela é chaveada por e-mail (não
    -- existe no início da jornada), tem janela de leitura de 24h e não guarda
    -- host. status_no_vinculo preserva o status na visita (RN033): domínio
    -- ativo que depois ficou pendente mantém o pixel do tráfego que recebeu.
    CREATE TABLE IF NOT EXISTS visitor_dominios (
      visitor_id text PRIMARY KEY,
      host text NOT NULL,
      afiliado_id integer,
      funil text,
      status_no_vinculo text,
      criado_em timestamptz NOT NULL DEFAULT now(),
      atualizado_em timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS visitor_dominios_atualizado_idx ON visitor_dominios (atualizado_em DESC);
    CREATE INDEX IF NOT EXISTS visitor_dominios_host_idx ON visitor_dominios (lower(host));

    -- Pixel por PRODUTO do afiliado (RN039). O webhook da Perfect Pay nem
    -- sempre identifica o domínio da venda, mas SEMPRE traz o product.code
    -- (PPPBFSK2 etc.). Cada afiliado mapeia seus produtos a um pixel/token
    -- específico, e o Purchase usa esse mapeamento como primeira fonte.
    -- product_code é o código da PerfectPay (product.code do payload).
    CREATE TABLE IF NOT EXISTS pixel_produto (
      afiliado_id  integer NOT NULL REFERENCES afiliados(id) ON DELETE CASCADE,
      product_code text    NOT NULL,
      product_name text    NOT NULL DEFAULT '',
      pixel_id     text    NOT NULL,
      pixel_token  text    NOT NULL,
      criado_em    timestamptz NOT NULL DEFAULT now(),
      atualizado_em timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (afiliado_id, product_code)
    );
    CREATE INDEX IF NOT EXISTS pixel_produto_code_idx ON pixel_produto (product_code);

    -- product_code na venda: rastreabilidade de qual produto PP gerou a venda.
    ALTER TABLE vendas ADD COLUMN IF NOT EXISTS product_code text;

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
      tiktok_pixel_id text,
      tiktok_token text,
      nome text,
      atualizado_em timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (funil, idioma)
    );
    ALTER TABLE pixel_produtor ADD COLUMN IF NOT EXISTS tiktok_pixel_id text;
    ALTER TABLE pixel_produtor ADD COLUMN IF NOT EXISTS tiktok_token text;
    -- Pixel do produtor preso a um funil inexistente fica inalcançável pela
    -- tela (a lista é por funil). CASCADE limpa junto.
    ALTER TABLE pixel_produtor DROP CONSTRAINT IF EXISTS pixel_produtor_funil_fk;
    DO $fk$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pixel_produtor_funil_fk' AND connamespace = current_schema()::regnamespace) THEN
        ALTER TABLE pixel_produtor
          ADD CONSTRAINT pixel_produtor_funil_fk FOREIGN KEY (funil) REFERENCES funis(id) ON DELETE CASCADE NOT VALID;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pixel_produtor p WHERE NOT EXISTS (SELECT 1 FROM funis f WHERE f.id = p.funil)) THEN
        ALTER TABLE pixel_produtor VALIDATE CONSTRAINT pixel_produtor_funil_fk;
      END IF;
    END $fk$;

    -- Sessões do Robô de teste. Existem só para o painel reconhecer o que o
    -- iframe reporta: guardam o esperado (afiliado, funil, pixel, idioma) e
    -- expiram em minutos. A coluna alvo é o que o robô digita (usuário ou
    -- telefone).
    CREATE TABLE IF NOT EXISTS robo_sessoes (
      sessao text PRIMARY KEY,
      afiliado_id integer REFERENCES afiliados(id) ON DELETE CASCADE,
      funil text NOT NULL,
      idioma text NOT NULL,
      pixel_id text,
      base_url text NOT NULL,
      alvo text,
      codigo text,
      criado_em timestamptz NOT NULL DEFAULT now(),
      expira_em timestamptz NOT NULL
    );
    CREATE INDEX IF NOT EXISTS robo_sessoes_expira ON robo_sessoes (expira_em);
    ALTER TABLE robo_sessoes ADD COLUMN IF NOT EXISTS codigo text;

    CREATE TABLE IF NOT EXISTS tiktok_event_logs (
      id serial PRIMARY KEY,
      event_name text,
      event_id text,
      pixel_id text,
      funil text,
      sucesso boolean NOT NULL DEFAULT false,
      erro text,
      page_url text,
      criado_em timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS tiktok_event_logs_funil_idx ON tiktok_event_logs (funil, criado_em DESC);

    CREATE TABLE IF NOT EXISTS marcos (
      id serial PRIMARY KEY,
      nome text NOT NULL,
      valor numeric NOT NULL CHECK (valor > 0),
      emblema bytea NOT NULL,
      emblema_mime text NOT NULL,
      ativo boolean NOT NULL DEFAULT true,
      criado_em timestamptz NOT NULL DEFAULT now(),
      atualizado_em timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS desafios (
      id serial PRIMARY KEY,
      nome text NOT NULL,
      valor numeric NOT NULL CHECK (valor > 0),
      funil text NOT NULL REFERENCES funis(id) ON DELETE CASCADE,
      periodo text NOT NULL CHECK (periodo IN ('semanal', 'mensal')),
      emblema bytea NOT NULL,
      emblema_mime text NOT NULL,
      ativo boolean NOT NULL DEFAULT true,
      criado_em timestamptz NOT NULL DEFAULT now(),
      atualizado_em timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS desafios_funil_idx ON desafios (funil);
    CREATE INDEX IF NOT EXISTS desafios_ativo_idx ON desafios (ativo, periodo);
    -- A tabela pode ter nascido sem CASCADE. Sem isso, apagar o funil falha
    -- enquanto existir desafio, e as outras FKs de funil já saem juntas.
    ALTER TABLE desafios DROP CONSTRAINT IF EXISTS desafios_funil_fkey;
    DO $fk$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'desafios_funil_fk' AND connamespace = current_schema()::regnamespace) THEN
        ALTER TABLE desafios
          ADD CONSTRAINT desafios_funil_fk FOREIGN KEY (funil) REFERENCES funis(id) ON DELETE CASCADE;
      END IF;
    END $fk$;

    CREATE INDEX IF NOT EXISTS vendas_codigo_lower_idx
      ON vendas (lower(codigo))
      WHERE codigo IS NOT NULL AND btrim(codigo) <> '';
    CREATE INDEX IF NOT EXISTS vendas_funil_criado_idx
      ON vendas (lower(funil), criado_em DESC);
  `);

  // Semeadura na MESMA transação do DDL (e já com o schema pronto). Antes ela
  // rodava depois do COMMIT: o DDL commitado destravava as outras instâncias,
  // que então tocavam tabelas enquanto a primeira ainda escrevia a semeadura —
  // deadlock de relation lock entre elas.
}

/**
 * Dados/semeadura. Roda com o schema pronto, na mesma transação/conexão, e é
 * idempotente. Chamada por `criar()`.
 */
async function semearDados(q: typeof sql) {
  await semearAdmin(q);
  await ligarAfiliadosUsuarios(q);

  // O cadastro não tem mais código de plataforma: quem veio antes ganha a
  // identidade interna (AFF-0005) se estiver vazio. `codigo_perfectpay` fica
  // só como legado de busca, e a migração abaixo copia os códigos para os
  // checkouts.
  // Código já existente NÃO é sobrescrito: é ele que está nos links já
  // divulgados pelo afiliado.
  await q(
    `UPDATE afiliados SET codigo = 'AFF-' || lpad(id::text, 4, '0') WHERE COALESCE(codigo, '') = ''`,
  ).catch(() => []);

  // Leva o código legado do cadastro para `afiliado_codigos` como coringa. Fica
  // aqui (e não numa rota) porque depende do schema pronto e é idempotente.
  // Import dinâmico: `afiliado-codigos` importa este módulo de volta.
  try {
    const { migrarCodigosLegados } = await import("./afiliado-migracao");
    await migrarCodigosLegados(q);
  } catch (erro) {
    // Migração não pode impedir o painel de subir; o cadastro legado ainda vale.
    console.error("[schema] migracao de codigos falhou:", (erro as Error).message);
  }
}
/**
 * Aplica o schema uma vez por processo, com lock no banco.
 *
 * Antes: `garantirSchema()` rodava ~35 DDLs no primeiro request e, sem lock,
 * duas instâncias subindo juntas executavam `ALTER TABLE` concorrente; as DDLs
 * também não estavam em transação, então falha no meio deixava schema parcial
 * que `CREATE TABLE IF NOT EXISTS` não conserta. O advisory lock serializa a
 * subida, e a transação garante tudo ou nada.
 *
 * Ambas as coisas dependem de estado de SESSÃO, então precisam da mesma conexão
 * — ver `criar()`. O lock é transacional (`pg_advisory_xact_lock`), então o
 * próprio Postgres o solta e a conexão nunca volta ao pool segurando ele.
 *
 * A chave é fixa — é um "nome" do lock, não um dado.
 */
const TRAVA_SCHEMA = 918_273_645;

export function garantirSchema() {
  if (!pronto) {
    pronto = criar().catch((erro) => {
      pronto = null;
      throw erro;
    });
  }
  return pronto;
}
