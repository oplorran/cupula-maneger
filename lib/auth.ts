import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { afiliadoDoUsuario, codigoDeDivulgacao } from "./afiliado-identidade";
import { sql } from "./db";
import { garantirSchema } from "./schema";

export type Sessao = {
  papel: "admin" | "afiliado";
  email: string;
  nome?: string;
  codigo?: string;
  usuarioId: number;
};

/** Afiliado ligado a esta sessão (preenchido só no papel `afiliado`). */
export type SessaoAfiliado = Sessao & { afiliadoId: number; codigoDivulgacao: string };

const COOKIE = { admin: "cm_admin", afiliado: "cm_afiliado" } as const;
const DIAS_SESSAO = 7;

export function opcoesCookie(papel: "admin" | "afiliado", valor: string, maxAge = DIAS_SESSAO * 86400) {
  return {
    name: COOKIE[papel],
    value: valor,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge,
    secure: process.env.NODE_ENV === "production",
  };
}

export function nomeCookie(papel: "admin" | "afiliado") {
  return COOKIE[papel];
}

export async function abrirSessao(usuarioId: number, papel: "admin" | "afiliado", dias = DIAS_SESSAO) {
  const id = randomBytes(32).toString("base64url");
  await sql(
    `INSERT INTO sessoes (id, usuario_id, expira_em) VALUES ($1, $2, now() + make_interval(days => $3::int))`,
    [id, usuarioId, dias],
  );
  await sql(`DELETE FROM sessoes WHERE expira_em < now()`);
  void papel;
  return id;
}

export async function encerrarSessao(id?: string | null) {
  if (!id) return;
  await sql(`DELETE FROM sessoes WHERE id = $1`, [id]);
}

async function lerSessao(papel: "admin" | "afiliado"): Promise<Sessao | null> {
  try {
    const jar = await cookies();
    const id = jar.get(COOKIE[papel])?.value;
    if (!id || id.length < 20) return null;
    await garantirSchema();
    // Para o afiliado a condição é ter cadastro de afiliado, não o papel: o
    // admin que também é afiliado continua `admin` e ainda assim entra no
    // painel de afiliado. O cookie é que separa as duas sessões.
    const rows = await sql<{ email: string; codigo: string | null; id: number; nome: string | null }>(
      `SELECT u.id, u.email, u.codigo, u.nome
         FROM sessoes s
         JOIN usuarios u ON u.id = s.usuario_id
        WHERE s.id = $1 AND s.expira_em > now() AND u.ativo = true
          AND (
            ($2 = 'admin' AND u.papel = 'admin')
            OR ($2 = 'afiliado' AND EXISTS (SELECT 1 FROM afiliados a WHERE a.usuario_id = u.id AND a.ativo = true))
          )
        LIMIT 1`,
      [id, papel],
    );
    if (!rows.length) return null;
    return {
      papel,
      email: rows[0].email,
      nome: rows[0].nome || undefined,
      codigo: rows[0].codigo || undefined,
      usuarioId: rows[0].id,
    };
  } catch {
    return null;
  }
}

export function sessaoAdmin() {
  return lerSessao("admin");
}

/**
 * Sessão de afiliado já com o cadastro resolvido.
 *
 * O afiliado não é mais achado por código (o código agora é do checkout): o
 * vínculo é o usuário logado. Devolver o `afiliadoId` aqui evita cada tela ter
 * que repetir a busca — e evita o painel abrir "vazio" quando o código muda.
 */
export async function sessaoAfiliado(): Promise<SessaoAfiliado | null> {
  const s = await lerSessao("afiliado");
  if (!s) return null;
  const af = await afiliadoDoUsuario(s.usuarioId);
  if (!af || !af.ativo) return null;
  return { ...s, afiliadoId: Number(af.id), codigoDivulgacao: codigoDeDivulgacao(af), codigo: af.codigo || undefined };
}

export async function idDoCookie(papel: "admin" | "afiliado") {
  try {
    const jar = await cookies();
    return jar.get(COOKIE[papel])?.value || "";
  } catch {
    return "";
  }
}
