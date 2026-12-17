import { sql } from "./db";
import { garantirSchema } from "./schema";
import { hashSenha } from "./senha";

/**
 * Identidade do afiliado.
 *
 * O afiliado não tem mais código de plataforma no cadastro: o código de
 * comissão pertence ao checkout (ver `afiliado-codigos.ts`). O que sobra é uma
 * identidade INTERNA (`AFF-0007`), gerada sozinha, usada só para o painel e
 * para o `aff=` do link de entrada. Ela nunca é pedida a quem cadastra.
 *
 * A conta também não é encontrada por código: o vínculo é `afiliados.usuario_id`
 * → `usuarios.id`, criado junto com o acesso. Assim trocar/tirar um código de
 * produto não mexe em login, e o painel segue achando o afiliado.
 */

export type AfiliadoBasico = {
  id: number;
  nome: string | null;
  email: string;
  codigo: string;
  ativo: boolean;
  usuario_id: number | null;
};

function codigoInterno(id: number): string {
  return `AFF-${String(id).padStart(4, "0")}`;
}

/** Afiliado de uma sessão, pelo usuário logado. */
export async function afiliadoDoUsuario(usuarioId: number): Promise<AfiliadoBasico | null> {
  await garantirSchema();
  const rows = await sql<AfiliadoBasico>(
    `SELECT id, nome, email, codigo, ativo, usuario_id FROM afiliados WHERE usuario_id = $1 LIMIT 1`,
    [Number(usuarioId) || 0],
  );
  return rows[0] || null;
}

/**
 * Cria ou atualiza o afiliado e o acesso do painel.
 *
 * Não recebe código: gera a identidade interna depois do id existir. Quando o
 * e-mail já existe, atualiza o cadastro (e a senha, se veio) em vez de falhar,
 * que é o que o formulário do admin espera.
 */
export async function salvarAfiliado(entrada: {
  nome: string;
  email: string;
  senha: string;
  id?: number;
}): Promise<{ ok: true; id: number } | { ok: false; motivo: string }> {
  await garantirSchema();
  const email = String(entrada.email || "").trim().toLowerCase();
  const nome = String(entrada.nome || "").trim();
  const senha = String(entrada.senha || "");
  if (!email) return { ok: false, motivo: "dados" };
  if (!nome) return { ok: false, motivo: "dados" };

  const porId = entrada.id ? await sql<{ id: number; usuario_id: number | null }>(
    `SELECT id, usuario_id FROM afiliados WHERE id = $1 LIMIT 1`,
    [Number(entrada.id)],
  ) : [];
  const existente = porId[0]
    ? porId
    : await sql<{ id: number; usuario_id: number | null }>(
        `SELECT id, usuario_id FROM afiliados WHERE email = $1 LIMIT 1`,
        [email],
      );

  // Editar o e-mail do afiliado é editar o e-mail do acesso: os dois são a mesma
  // pessoa. O conflito de e-mail já é barrado pelo UNIQUE e vira `duplicado`.
  let usuarioId = existente[0]?.usuario_id || 0;
  if (usuarioId) {
    await sql(
      `UPDATE usuarios SET email = $2, ativo = true WHERE id = $1`,
      [usuarioId, email],
    );
    if (senha) {
      await sql(`UPDATE usuarios SET senha_hash = $2, nome = $3 WHERE id = $1`, [usuarioId, hashSenha(senha), nome]);
    } else {
      await sql(`UPDATE usuarios SET nome = $2 WHERE id = $1`, [usuarioId, nome]);
    }
  } else {
    if (!senha) return { ok: false, motivo: "senha" };
    const u = await sql<{ id: number }>(
      `INSERT INTO usuarios (email, senha_hash, papel, nome)
       VALUES ($1,$2,'afiliado',$3)
       ON CONFLICT (email) DO UPDATE SET senha_hash = EXCLUDED.senha_hash, papel = 'afiliado',
         nome = EXCLUDED.nome, ativo = true
       RETURNING id`,
      [email, hashSenha(senha), nome],
    );
    usuarioId = Number(u[0]?.id);
    if (!usuarioId) return { ok: false, motivo: "banco" };
  }

  const alvoId = existente[0]?.id;
  const af = alvoId
    ? await sql<{ id: number }>(
        `UPDATE afiliados SET nome = $2, email = $3, usuario_id = $4, ativo = true WHERE id = $1 RETURNING id`,
        [alvoId, nome, email, usuarioId],
      )
    : await sql<{ id: number }>(
        `INSERT INTO afiliados (nome, email, usuario_id, ativo) VALUES ($1,$2,$3,true) RETURNING id`,
        [nome, email, usuarioId],
      );
  const id = Number(af[0]?.id);
  if (!id) return { ok: false, motivo: "banco" };

  // Identidade interna para quem ainda não tem (cadastro novo ou legado).
  await sql(`UPDATE afiliados SET codigo = $2 WHERE id = $1 AND COALESCE(codigo, '') = ''`, [
    id,
    codigoInterno(id),
  ]);

  return { ok: true, id };
}

/** Remove o afiliado junto com o acesso e tudo que pende dele. */
export async function removerAfiliado(id: number): Promise<void> {
  await garantirSchema();
  const rows = await sql<{ usuario_id: number | null }>(
    `SELECT usuario_id FROM afiliados WHERE id = $1 LIMIT 1`,
    [Number(id) || 0],
  );
  await sql(`DELETE FROM afiliados WHERE id = $1`, [Number(id) || 0]);
  const usuarioId = rows[0]?.usuario_id;
  if (usuarioId) {
    await sql(`DELETE FROM usuarios WHERE id = $1 AND papel = 'afiliado'`, [usuarioId]);
  }
}

/**
 * Quem é o dono de um código qualquer (padrão, do cadastro legado ou por
 * checkout). O `aff=` do link de entrada pode chegar em qualquer um deles.
 */
export async function donoDoCodigo(codigo: string): Promise<number | null> {
  await garantirSchema();
  const alvo = String(codigo || "").trim().toUpperCase();
  if (!alvo) return null;
  const rows = await sql<{ id: number }>(
    `SELECT a.id FROM afiliados a
      WHERE a.ativo = true
        AND (a.codigo = $1 OR a.codigo_perfectpay = $1
             OR EXISTS (SELECT 1 FROM afiliado_codigos ac
                         WHERE ac.afiliado_id = a.id AND ac.codigo = $1))
      LIMIT 1`,
    [alvo],
  );
  return rows[0] ? Number(rows[0].id) : null;
}

/**
 * Código de divulgação do afiliado: o do código do cadastro legado, senão a
 * identidade interna. É o que vai no `aff=` do link de entrada, e o gateway
 * aceita qualquer um dos dois.
 */
export function codigoDeDivulgacao(af: { codigo: string | null; codigo_perfectpay?: string | null }): string {
  return String(af.codigo || "").trim() || String(af.codigo_perfectpay || "").trim();
}
