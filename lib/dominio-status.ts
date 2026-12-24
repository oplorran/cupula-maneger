import { verificarDominioCupula } from "@/lib/cupula-mcp";
import { sql } from "@/lib/db";
import { dominioAtivoNaCupula } from "@/lib/dominio-status-regra";
import { garantirSchema } from "@/lib/schema";

const TETO_ABERTURA_MS = 10_000;

export { dominioAtivoNaCupula };

type LinhaPendente = {
  host: string;
  cupula_id: string | null;
  nameservers: string | null;
};

async function gravarConsulta(
  afiliadoId: number,
  host: string,
  nameserversAtuais: string | null,
  chk: { status: string; nameservers: string[]; ativo: boolean },
) {
  const ns = chk.nameservers.length ? chk.nameservers.join("\n") : nameserversAtuais || "";
  await sql(
    `UPDATE afiliado_dominios
        SET status = $2, dns = $3, nameservers = $4, atualizado_em = now()
      WHERE host = $1 AND afiliado_id = $5`,
    [
      host,
      chk.ativo ? "ativo" : "pendente",
      chk.status || (chk.ativo ? "active" : "pending"),
      ns,
      afiliadoId,
    ],
  );
}

/**
 * Confere um domínio do afiliado na Cúpula e grava o resultado.
 * Falha da Cúpula sobe para o chamador e não altera o status.
 */
export async function sincronizarDominioDoAfiliado(afiliadoId: number, host: string) {
  await garantirSchema();
  const row = await sql<LinhaPendente>(
    `SELECT host, cupula_id, nameservers
       FROM afiliado_dominios
      WHERE host = $1 AND afiliado_id = $2
      LIMIT 1`,
    [host, afiliadoId],
  );
  if (!row[0]) return null;
  const chk = await verificarDominioCupula(row[0].cupula_id || "", host);
  await gravarConsulta(afiliadoId, host, row[0].nameservers, chk);
  return chk;
}

/**
 * Ao abrir o painel, reconsulta só os domínios ainda pendentes.
 * Não rebaixa domínio já ativo. Falha ou teto de tempo preserva o status atual.
 */
export async function sincronizarPendentesDoAfiliado(afiliadoId: number) {
  await garantirSchema();
  const rows = await sql<LinhaPendente>(
    `SELECT host, cupula_id, nameservers
       FROM afiliado_dominios
      WHERE afiliado_id = $1 AND status = 'pendente'
      ORDER BY id`,
    [afiliadoId],
  );
  const inicio = Date.now();
  for (const row of rows) {
    if (Date.now() - inicio >= TETO_ABERTURA_MS) break;
    try {
      const chk = await verificarDominioCupula(row.cupula_id || "", row.host);
      await gravarConsulta(afiliadoId, row.host, row.nameservers, chk);
    } catch (erro) {
      console.error("[dominio-status]", row.host, erro instanceof Error ? erro.message : erro);
    }
  }
}
