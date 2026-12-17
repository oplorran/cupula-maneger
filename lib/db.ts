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
