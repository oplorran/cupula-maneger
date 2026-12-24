import { sql } from "./db";
import { garantirSchema } from "./schema";
import { plataformaDoLink } from "./plataforma";

/**
 * Código de afiliado POR CHECKOUT.
 *
 * A PerfectPay emite um código por produto e o checkout dela só credita o
 * código daquele produto. Guardar um código só no cadastro fazia o front e o
 * upsell saírem com o mesmo código, e a venda do upsell entrava como tráfego
 * do produtor — sem erro visível, só comissão perdida.
 *
 * Por isso o código NÃO é do afiliado, é do checkout: uma linha por
 * (afiliado, funil, idioma, slot). Quem cadastra o afiliado não precisa saber
 * código nenhum — ele só é pedido quando o afiliado é colocado num produto.
 *
 * A plataforma é propriedade do CHECKOUT, não do código digitado: sai sempre do
 * link cadastrado pelo admin (`checkout_links`). O código então só precisa
 * casar com o formato daquela plataforma. Um PPA num checkout Paggins não
 * credita ninguém, e o sistema barra antes de gravar.
 */

export type CodigoDoAfiliado = {
  id: number;
  funil: string;
  idioma: string;
  slot: string;
  plataforma: string;
  codigo: string;
  criado_em: string;
};

const SLOTS_UPSELL = /^(up|cu)[1-9]$/;
const RE_PP = /^PPA[0-9A-Z]{3,}$/;

/** Normaliza o slot: minúsculo, sem espaço; 'produto' vira 'front'. */
export function normalizarSlot(bruto: unknown): string {
  const v = String(bruto || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!v || v === "produto" || v === "principal") return "front";
  return v;
}

/**
 * Plataforma dona do formato do código, ou '' se não casar nenhum.
 *
 * Continua existindo porque o código DIGITADO ainda pode ser de qualquer
 * plataforma; o que manda é o link do checkout.
 */
export function plataformaDoCodigo(codigo: string): "perfectpay" | "paggins" | "" {
  const c = String(codigo || "").trim().toUpperCase();
  if (RE_PP.test(c)) return "perfectpay";
  if (c.length >= 5 && /[0-9]/.test(c) && /^[A-Z0-9]+$/.test(c)) return "paggins";
  return "";
}

/** O código casa com o formato exigido pela plataforma do checkout? */
function formatoServe(plataforma: string, codigo: string): boolean {
  const dona = plataformaDoCodigo(codigo);
  if (!dona) return false;
  // Paggins aceita qualquer coisa alfanumérica com dígito; PerfectPay exige PPA.
  if (plataforma === "perfectpay") return dona === "perfectpay";
  if (plataforma === "paggins") return dona === "paggins";
  return false;
}

/** Plataforma do checkout cadastrado para o slot, ou '' se não há link. */
async function plataformaDoCheckout(funil: string, idioma: string, slot: string): Promise<string> {
  const rows = await sql<{ link: string }>(
    `SELECT link FROM checkout_links WHERE funil = $1 AND idioma = $2 AND produto = $3 LIMIT 1`,
    [String(funil || "").trim().toLowerCase(), idioma, normalizarSlot(slot)],
  );
  return rows[0] ? plataformaDoLink(rows[0].link) : "";
}

export async function listarCodigos(afiliadoId: number): Promise<CodigoDoAfiliado[]> {
  await garantirSchema();
  return sql<CodigoDoAfiliado>(
    `SELECT id, funil, idioma, slot, plataforma, codigo, criado_em
       FROM afiliado_codigos WHERE afiliado_id = $1 AND slot <> ''
      ORDER BY funil, idioma, slot`,
    [afiliadoId],
  );
}

/**
 * Grava (ou troca) o código de um slot. A plataforma sai do checkout; o código
 * precisa casar com ela e não pode pertencer a outro afiliado no mesmo produto.
 */
export async function salvarCodigo(entrada: {
  afiliadoId: number;
  funil: string;
  idioma: string;
  slot: string;
  codigo: string;
}): Promise<{ ok: true; id: number } | { ok: false; motivo: string }> {
  await garantirSchema();
  const afiliadoId = Number(entrada.afiliadoId);
  const funil = String(entrada.funil || "").trim().toLowerCase();
  const idioma = String(entrada.idioma || "en").trim().toLowerCase();
  const slot = normalizarSlot(entrada.slot);
  const codigo = String(entrada.codigo || "").trim().toUpperCase();
  if (!afiliadoId || !funil || !idioma) return { ok: false, motivo: "dados" };

  const plataforma = await plataformaDoCheckout(funil, idioma, slot);
  if (!plataforma) return { ok: false, motivo: "checkout" };
  if (!formatoServe(plataforma, codigo)) return { ok: false, motivo: "formato" };

  // O código é a conta do afiliado, então a unicidade é por dono — nunca por
  // par slot-código (o mesmo código repete entre upsells do mesmo afiliado).
  // O gatilho `afiliado_codigos_dono_marca` também barra, para o caso de duas
  // gravações concorrentes; aqui é só para dar mensagem antes de inserir.
  const conflito = await sql<{ afiliado_id: number }>(
    `SELECT afiliado_id FROM afiliado_codigos
      WHERE plataforma = $1 AND upper(codigo) = upper($2) AND afiliado_id <> $3 LIMIT 1`,
    [plataforma, codigo, afiliadoId],
  );
  if (conflito[0]) return { ok: false, motivo: "em_uso" };

  try {
    const r = await sql<{ id: number }>(
      `INSERT INTO afiliado_codigos (afiliado_id, funil, idioma, slot, plataforma, codigo)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (afiliado_id, funil, idioma, slot, plataforma)
       DO UPDATE SET codigo = EXCLUDED.codigo
       RETURNING id`,
      [afiliadoId, funil, idioma, slot, plataforma, codigo],
    );
    return { ok: true, id: Number(r[0]?.id) };
  } catch (erro) {
    if (/afiliado_codigos_dono/i.test(erro instanceof Error ? erro.message : "")) {
      return { ok: false, motivo: "em_uso" };
    }
    throw erro;
  }
}

export async function apagarCodigo(afiliadoId: number, id: number): Promise<boolean> {
  await garantirSchema();
  const r = await sql<{ id: number }>(
    `DELETE FROM afiliado_codigos WHERE id = $1 AND afiliado_id = $2 RETURNING id`,
    [Number(id) || 0, Number(afiliadoId) || 0],
  );
  return Boolean(r[0]);
}

/**
 * Código a usar para um afiliado no slot pedido.
 *
 * Só o código do próprio slot serve: não existe mais coringa nem queda para o
 * código do cadastro. Um upsell servido com o código do front vende e **não**
 * paga o afiliado, então "não achei" precisa virar "não achei", não um palpite.
 */
export async function codigoParaSlot(entrada: {
  afiliadoId: number;
  funil: string;
  idioma: string;
  slot: string;
  plataforma: "perfectpay" | "paggins";
}): Promise<{ codigo: string; origem: "slot" | "nenhum" }> {
  await garantirSchema();
  const funil = String(entrada.funil || "").trim().toLowerCase();
  const idioma = String(entrada.idioma || "en").trim().toLowerCase();
  const slot = normalizarSlot(entrada.slot);

  const rows = await sql<{ codigo: string }>(
    `SELECT codigo FROM afiliado_codigos
      WHERE afiliado_id = $1 AND funil = $2 AND idioma = $3
        AND plataforma = $4 AND slot = $5
      LIMIT 1`,
    [entrada.afiliadoId, funil, idioma, entrada.plataforma, slot],
  );
  return rows[0] ? { codigo: rows[0].codigo, origem: "slot" } : { codigo: "", origem: "nenhum" };
}

/**
 * Buracos: checkouts que existem e o afiliado ainda não tem código. É o que a
 * tela do afiliado lista para ser preenchido, e o que o admin vê ao liberar um
 * funil.
 */
export async function buracos(
  afiliadoId: number,
): Promise<Array<{ funil: string; idioma: string; slot: string; plataforma: string }>> {
  await garantirSchema();
  const rows = await sql<{ funil: string; idioma: string; slot: string; link: string }>(
    `SELECT c.funil, c.idioma, c.produto AS slot, c.link
       FROM checkout_links c
      WHERE c.link <> ''
        AND NOT EXISTS (
          SELECT 1 FROM afiliado_codigos ac
           WHERE ac.afiliado_id = $1 AND ac.funil = c.funil
             AND ac.idioma = c.idioma AND ac.slot = c.produto
        )
      ORDER BY c.funil, c.idioma, c.produto`,
    [afiliadoId],
  );
  return rows
    .map((r) => ({
      funil: r.funil,
      idioma: r.idioma,
      slot: normalizarSlot(r.slot),
      plataforma: plataformaDoLink(r.link),
    }))
    // Checkout de plataforma não suportada não tem código a preencher.
    .filter((b) => b.plataforma !== "");
}

/** Plataforma do slot, pelo link de checkout cadastrado para ele. */
export async function plataformaDoSlot(
  funil: string,
  idioma: string,
  slot: string,
): Promise<"perfectpay" | "paggins" | ""> {
  await garantirSchema();
  const rows = await sql<{ link: string }>(
    `SELECT link FROM checkout_links WHERE funil = $1 AND idioma = $2 AND produto = $3 LIMIT 1`,
    [String(funil || "").toLowerCase(), String(idioma || "en").toLowerCase(), normalizarSlot(slot)],
  );
  return rows[0] ? (plataformaDoLink(rows[0].link) as "perfectpay" | "paggins" | "") : "";
}

/** Um slot é de upsell? Upsell sem código próprio é o risco maior. */
export function ehUpsell(slot: string): boolean {
  return SLOTS_UPSELL.test(normalizarSlot(slot));
}
