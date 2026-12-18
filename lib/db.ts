import { Pool, type QueryResultRow } from "pg";

/**
 * Pool unico do Postgres. `PGHOSTS` aceita lista separada por virgula (rede
 * interna/Tailscale); a primeira que conectar vence. Usado por todo o painel e
 * pelo modelo de funil (o funil fala com este banco pelo protocolo de
 * integracao via HTTP, nao direto, mas o schema e o mesmo).
 */

let poolPlotado: Promise<Pool> | null = null;

function candidatos(): string[] {
  const bruto = process.env.PGHOSTS || process.env.PGHOST || "127.0.0.1";
  return bruto.split(",").map((h) => h.trim()).filter(Boolean);
}

export function novaConexao(): Pool {
  return new Pool({
    host: candidatos()[0],
    port: Number(process.env.PGPORT || 5432),
    database: process.env.PGDATABASE || "s_cupula_manager",
    user: process.env.PGUSER || "s_cupula_manager",
    password: process.env.PGPASSWORD || "",
    max: 8,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 8_000,
  });
}

async function conectar(): Promise<Pool> {
  let ultimo: unknown = null;
  for (const host of candidatos()) {
    const p = new Pool({
      host,
      port: Number(process.env.PGPORT || 5432),
      database: process.env.PGDATABASE || "s_cupula_manager",
      user: process.env.PGUSER || "s_cupula_manager",
      password: process.env.PGPASSWORD || "",
      max: 8,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 8_000,
    });
    try {
      await p.query("select 1");
      return p;
    } catch (e) {
      ultimo = e;
      await p.end().catch(() => {});
    }
  }
  throw ultimo instanceof Error ? ultimo : new Error("postgres indisponivel");
}

export function pool(): Promise<Pool> {
  if (!poolPlotado) {
    poolPlotado = conectar().catch((e) => {
      poolPlotado = null;
      throw e;
    });
  }
  return poolPlotado;
}

export async function sql<T extends QueryResultRow = QueryResultRow>(texto: string, params: unknown[] = []): Promise<T[]> {
  const p = await pool();
  const r = await p.query<T>(texto, params);
  return r.rows;
}

/**
 * Caso de uso real de uma conexão emprestada: `garantirSchema` precisa de
 * `pg_advisory_lock` e de `BEGIN` na MESMA sessão (o lock é da sessão).
 *
 * Diferente de `transaction()`, a transação é aberta por quem chama — o lock
 * precisa vir antes dela e ser solto depois do commit/rollback.
 */
export async function conexao<T>(fn: (q: typeof sql) => Promise<T>): Promise<T> {
  const p = await pool();
  const cliente = await p.connect();
  const q = (async (texto: string, params: unknown[] = []) => {
    const r = await cliente.query(texto, params);
    return r.rows;
  }) as typeof sql;
  try {
    return await fn(q);
  } finally {
    cliente.release();
  }
}

/**
 * Executa um bloco numa única conexão, em transação.
 *
 * `sql()` pega uma conexão qualquer do pool a cada chamada, então uma sequência
 * de escritas que dependem uma da outra (liberar funil e gravar os códigos, por
 * exemplo) podia parar no meio com estado parcial: funil liberado e metade dos
 * upsells sem código — que é justamente o caso que a atribuição existe para
 * evitar. Dentro do bloco, use `q()`; tudo comita junto ou volta atrás junto.
 */
export async function transaction<T>(fn: (q: typeof sql) => Promise<T>): Promise<T> {
  const p = await pool();
  const cliente = await p.connect();
  const q = (async (texto: string, params: unknown[] = []) => {
    const r = await cliente.query(texto, params);
    return r.rows;
  }) as typeof sql;
  try {
    await cliente.query("BEGIN");
    const resultado = await fn(q);
    await cliente.query("COMMIT");
    return resultado;
  } catch (erro) {
    await cliente.query("ROLLBACK").catch(() => {});
    throw erro;
  } finally {
    cliente.release();
  }
}
