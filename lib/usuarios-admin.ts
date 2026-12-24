import { sql, transaction } from "./db";
import { hashSenha } from "./senha";
import { garantirSchema } from "./schema";
import {
  emailValido,
  motivoDesativar,
  nomeValido,
  normalizarEmail,
  senhaNovaValida,
} from "./usuarios-admin-regras";

export {
  EMAIL_MAXIMO,
  NOME_MAXIMO,
  SENHA_MAXIMA,
  SENHA_MINIMA,
  emailValido,
  motivoDesativar,
  nomeValido,
  normalizarEmail,
  senhaNovaValida,
} from "./usuarios-admin-regras";

export type AdminLista = {
  id: number;
  nome: string | null;
  email: string;
  ativo: boolean;
  criadoEm: string;
  tambemAfiliado: boolean;
};

export type MotivoUsuario =
  | "dados"
  | "senha"
  | "id"
  | "duplicado"
  | "email_afiliado"
  | "ultimo_admin"
  | "propria_conta"
  | "banco";

function isoDe(valor: Date | string): string {
  const data = valor instanceof Date ? valor : new Date(valor);
  return Number.isNaN(data.getTime()) ? "" : data.toISOString();
}

export async function listarAdmins(): Promise<AdminLista[]> {
  await garantirSchema();
  const rows = await sql<{
    id: number;
    nome: string | null;
    email: string;
    ativo: boolean;
    criado_em: Date | string;
    tambem_afiliado: boolean;
  }>(
    `SELECT u.id, u.nome, u.email, u.ativo, u.criado_em,
            EXISTS (SELECT 1 FROM afiliados a WHERE a.usuario_id = u.id) AS tambem_afiliado
       FROM usuarios u
      WHERE u.papel = 'admin'
      ORDER BY u.criado_em DESC, u.id DESC`,
  );
  return rows.map((r) => ({
    id: Number(r.id),
    nome: r.nome,
    email: r.email,
    ativo: Boolean(r.ativo),
    criadoEm: isoDe(r.criado_em),
    tambemAfiliado: Boolean(r.tambem_afiliado),
  }));
}

async function emailOcupado(
  q: typeof sql,
  email: string,
  ignorarId?: number,
): Promise<"duplicado" | "email_afiliado" | null> {
  const rows = await q<{ id: number; papel: string }>(
    `SELECT id, papel FROM usuarios WHERE email = $1 LIMIT 1`,
    [email],
  );
  const atual = rows[0];
  if (!atual) return null;
  if (ignorarId && Number(atual.id) === ignorarId) return null;
  return atual.papel === "afiliado" ? "email_afiliado" : "duplicado";
}

export async function criarAdmin(entrada: {
  nome: unknown;
  email: unknown;
  senha: unknown;
}): Promise<{ ok: true; id: number } | { ok: false; motivo: MotivoUsuario }> {
  await garantirSchema();
  const nome = nomeValido(entrada.nome);
  const email = normalizarEmail(entrada.email);
  const senha = String(entrada.senha || "");
  if (!nome || !emailValido(email)) return { ok: false, motivo: "dados" };
  if (!senhaNovaValida(senha)) return { ok: false, motivo: "senha" };

  try {
    return await transaction(async (q) => {
      const ocupado = await emailOcupado(q, email);
      if (ocupado) return { ok: false as const, motivo: ocupado };
      const rows = await q<{ id: number }>(
        `INSERT INTO usuarios (email, senha_hash, papel, nome, ativo)
         VALUES ($1, $2, 'admin', $3, true)
         RETURNING id`,
        [email, hashSenha(senha), nome],
      );
      const id = Number(rows[0]?.id);
      if (!id) return { ok: false as const, motivo: "banco" as const };
      return { ok: true as const, id };
    });
  } catch (erro) {
    const msg = erro instanceof Error ? erro.message : "";
    if (/duplicate|unique/i.test(msg)) return { ok: false, motivo: "duplicado" };
    return { ok: false, motivo: "banco" };
  }
}

export async function editarAdmin(entrada: {
  id: number;
  nome: unknown;
  email: unknown;
  senha: unknown;
}): Promise<{ ok: true; sessaoEncerrada: boolean } | { ok: false; motivo: MotivoUsuario }> {
  await garantirSchema();
  const id = Number(entrada.id);
  if (!Number.isInteger(id) || id <= 0) return { ok: false, motivo: "id" };
  const nome = nomeValido(entrada.nome);
  const email = normalizarEmail(entrada.email);
  const senha = String(entrada.senha || "");
  if (!nome || !emailValido(email)) return { ok: false, motivo: "dados" };
  if (senha && !senhaNovaValida(senha)) return { ok: false, motivo: "senha" };

  try {
    return await transaction(async (q) => {
      const atuais = await q<{ id: number; email: string }>(
        `SELECT id, email FROM usuarios WHERE id = $1 AND papel = 'admin' FOR UPDATE`,
        [id],
      );
      if (!atuais[0]) return { ok: false as const, motivo: "id" as const };
      const ocupado = await emailOcupado(q, email, id);
      if (ocupado) return { ok: false as const, motivo: ocupado };

      const emailMudou = atuais[0].email !== email;
      if (senha) {
        await q(`UPDATE usuarios SET nome = $2, email = $3, senha_hash = $4 WHERE id = $1 AND papel = 'admin'`, [
          id,
          nome,
          email,
          hashSenha(senha),
        ]);
      } else {
        await q(`UPDATE usuarios SET nome = $2, email = $3 WHERE id = $1 AND papel = 'admin'`, [id, nome, email]);
      }

      await q(`UPDATE afiliados SET nome = $2, email = $3 WHERE usuario_id = $1`, [id, nome, email]);

      const sessaoEncerrada = Boolean(senha) || emailMudou;
      if (sessaoEncerrada) {
        await q(`DELETE FROM sessoes WHERE usuario_id = $1`, [id]);
      }
      return { ok: true as const, sessaoEncerrada };
    });
  } catch (erro) {
    const msg = erro instanceof Error ? erro.message : "";
    if (/duplicate|unique/i.test(msg)) return { ok: false, motivo: "duplicado" };
    return { ok: false, motivo: "banco" };
  }
}

export async function definirAtivoAdmin(entrada: {
  id: number;
  ativo: boolean;
  operadorId: number;
}): Promise<{ ok: true } | { ok: false; motivo: MotivoUsuario }> {
  await garantirSchema();
  const id = Number(entrada.id);
  if (!Number.isInteger(id) || id <= 0) return { ok: false, motivo: "id" };

  try {
    return await transaction(async (q) => {
      const admins = await q<{ id: number; ativo: boolean }>(
        `SELECT id, ativo FROM usuarios WHERE papel = 'admin' ORDER BY id FOR UPDATE`,
      );
      const alvo = admins.find((a) => Number(a.id) === id);
      if (!alvo) return { ok: false as const, motivo: "id" as const };

      if (!entrada.ativo) {
        const motivo = motivoDesativar({
          alvoId: id,
          operadorId: entrada.operadorId,
          alvoAtivo: Boolean(alvo.ativo),
          adminsAtivos: admins.filter((a) => a.ativo).length,
        });
        if (motivo) return { ok: false as const, motivo };
      }

      await q(`UPDATE usuarios SET ativo = $2 WHERE id = $1 AND papel = 'admin'`, [id, entrada.ativo]);
      if (!entrada.ativo) {
        await q(`DELETE FROM sessoes WHERE usuario_id = $1`, [id]);
      }
      return { ok: true as const };
    });
  } catch {
    return { ok: false, motivo: "banco" };
  }
}
