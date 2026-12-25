import { siteCupulaDoFunil } from "@/lib/afiliado-funis";
import { cadastrarUrlCupula, publicarDominioProprio, verificarDominioCupula } from "@/lib/cupula-mcp";
import { sql } from "@/lib/db";
import { dominioAtivoNaCupula, dominioLigadoAoSite, statusDominioPublicado } from "@/lib/dominio-status-regra";
import { garantirSchema } from "@/lib/schema";

const TETO_ABERTURA_MS = 10_000;

export { dominioAtivoNaCupula };

type LinhaDominio = {
  host: string;
  funil: string | null;
  cupula_id: string | null;
  nameservers: string | null;
  status: string | null;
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

async function garantirVinculoDoFunil(host: string, funil: string | null) {
  const slug = await siteCupulaDoFunil(String(funil || ""));
  if (!slug) throw new Error("cupula_site");
  const cupula = await publicarDominioProprio(host, slug);
  try {
    await cadastrarUrlCupula(slug, `https://${host}/`);
  } catch (erro) {
    console.error("[dominio-status] cadastrar_url", host, erro instanceof Error ? erro.message : erro);
  }
  return dominioLigadoAoSite(cupula.site, slug);
}

/**
 * Confere um domínio do afiliado na Cúpula e grava o resultado.
 * Religa o host ao site molde do funil antes de olhar o DNS.
 * Falha da Cúpula sobe para o chamador e não altera o status.
 */
export async function sincronizarDominioDoAfiliado(afiliadoId: number, host: string) {
  await garantirSchema();
  const row = await sql<LinhaDominio>(
    `SELECT host, funil, cupula_id, nameservers, status
       FROM afiliado_dominios
      WHERE host = $1 AND afiliado_id = $2
      LIMIT 1`,
    [host, afiliadoId],
  );
  if (!row[0]) return null;
  const ligado = await garantirVinculoDoFunil(row[0].host, row[0].funil);
  const chk = await verificarDominioCupula(row[0].cupula_id || "", host);
  const ativo = statusDominioPublicado(chk.ativo, ligado) === "ativo";
  await gravarConsulta(afiliadoId, host, row[0].nameservers, { ...chk, ativo });
  return { ...chk, ativo, ligado };
}

/**
 * Ao abrir o painel, religa e reconsulta os domínios do afiliado.
 * Pendente entra primeiro. Falha ou teto de tempo preserva o status atual.
 */
export async function sincronizarPendentesDoAfiliado(afiliadoId: number) {
  await garantirSchema();
  const rows = await sql<LinhaDominio>(
    `SELECT host, funil, cupula_id, nameservers, status
       FROM afiliado_dominios
      WHERE afiliado_id = $1
      ORDER BY CASE WHEN status = 'ativo' THEN 1 ELSE 0 END, id`,
    [afiliadoId],
  );
  const inicio = Date.now();
  for (const row of rows) {
    if (Date.now() - inicio >= TETO_ABERTURA_MS) break;
    try {
      await sincronizarDominioDoAfiliado(afiliadoId, row.host);
    } catch (erro) {
      console.error("[dominio-status]", row.host, erro instanceof Error ? erro.message : erro);
    }
  }
}
