import { sql } from "./db";
import { garantirSchema } from "./schema";
import { plataformaDoLink } from "./plataforma";

/**
 * Código de afiliado por produto (slot).
 *
 * A PerfectPay emite um código por produto e o checkout dela só credita o
 * código daquele produto. Guardar um código só no cadastro fazia o front e o
 * upsell saírem com o mesmo código, e a venda do upsell entrava como tráfego
 * do produtor — sem erro visível, só comissão perdida.
 *
 * Aqui o código é uma linha com escopo: (afiliado, funil, idioma, slot).
 *  - `slot` vazio é o coringa do funil/idioma: serve quando o slot pedido não
 *    tem código próprio. É o caso da Paggins, que usa um código para a conta
 *    inteira, e é o legado de quem já estava cadastrado antes desta tabela.
 *  - `plataforma` vem do código, nunca do palpite: PPA é PerfectPay e o resto
 *    do formato Paggins. Só o código do formato do link credita.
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

const SLOTS_UPSELL = /^up[1-9]$/;
const RE_PP = /^PPA[0-9A-Z]{3,}$/;
const RE_PG = /^[A-Z]{3,}(?=[A-Z0-9]*[0-9])[A-Z0-9]{2,}$/;

/** Normaliza o slot: minúsculo, sem espaço; 'produto' vira 'front'. */
export function normalizarSlot(bruto: unknown): string {
  const v = String(bruto || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!v || v === "produto" || v === "principal") return "front";
  return v;
}

/**
 * Plataforma dona do formato do código, ou '' se não casar nenhum.
 *
 * O formato é o discriminador do sistema inteiro: código de uma plataforma
 * mandado para a outra não credita ninguém.
 */
export function plataformaDoCodigo(codigo: string): "perfectpay" | "paggins" | "" {
  const c = String(codigo || "").trim().toUpperCase();
  if (RE_PP.test(c)) return "perfectpay";
  if (RE_PG.test(c)) return "paggins";
  return "";
}

export async function listarCodigos(afiliadoId: number): Promise<CodigoDoAfiliado[]> {
  await garantirSchema();
  return sql<CodigoDoAfiliado>(
    `SELECT id, funil, idioma, slot, plataforma, codigo, criado_em
       FROM afiliado_codigos WHERE afiliado_id = $1
      ORDER BY funil, idioma, slot`,
    [afiliadoId],
  );
}

/**
 * Grava (ou troca) o código de um slot. Não aceita código de formato inválido
 * nem código que já pertença a outro afiliado na mesma plataforma.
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
  const plataforma = plataformaDoCodigo(codigo);
  if (!plataforma) return { ok: false, motivo: "formato" };

  // Um código da Paggins vale para vários slots do mesmo afiliado (a conta tem
  // um código só), então o teste de conflito é por dono de um código, não por
  // par slot-código.
  const conflito = await sql<{ afiliado_id: number }>(
    `SELECT afiliado_id FROM afiliado_codigos WHERE plataforma = $1 AND codigo = $2 AND afiliado_id <> $3 LIMIT 1`,
    [plataforma, codigo, afiliadoId],
  );
  if (conflito[0]) return { ok: false, motivo: "em_uso" };

  const r = await sql<{ id: number }>(
    `INSERT INTO afiliado_codigos (afiliado_id, funil, idioma, slot, plataforma, codigo)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (afiliado_id, funil, idioma, slot, plataforma)
     DO UPDATE SET codigo = EXCLUDED.codigo
     RETURNING id`,
    [afiliadoId, funil, idioma, slot, plataforma, codigo],
  );
  return { ok: true, id: Number(r[0]?.id) };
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
 * Ordem: código do slot exato → coringa do funil/idioma (`slot` vazio) →
 * coluna legada do cadastro (`codigo` / `codigo_perfectpay`, que são o coringa
 * de quem veio antes desta tabela).
 *
 * `origem` diz de onde saiu, e é o que o painel usa para mostrar buraco: um
 * upsell servido pelo coringa está vendendo **podendo não pagar** o afiliado.
 */
export async function codigoParaSlot(entrada: {
  afiliadoId: number;
  funil: string;
  idioma: string;
  slot: string;
  plataforma: "perfectpay" | "paggins";
}): Promise<{ codigo: string; origem: "slot" | "coringa" | "cadastro" | "nenhum" }> {
  await garantirSchema();
  const funil = String(entrada.funil || "").trim().toLowerCase();
  const idioma = String(entrada.idioma || "en").trim().toLowerCase();
  const slot = normalizarSlot(entrada.slot);

  const rows = await sql<{ codigo: string; slot: string }>(
    `SELECT codigo, slot FROM afiliado_codigos
      WHERE afiliado_id = $1 AND funil = $2 AND idioma = $3
        AND plataforma = $4 AND slot IN ($5, '')
      ORDER BY (slot = $5) DESC
      LIMIT 1`,
    [entrada.afiliadoId, funil, idioma, entrada.plataforma, slot],
  );
  if (rows[0]) return { codigo: rows[0].codigo, origem: rows[0].slot ? "slot" : "coringa" };

  const cad = await sql<{ codigo: string | null; codigo_perfectpay: string | null }>(
    `SELECT codigo, codigo_perfectpay FROM afiliados WHERE id = $1 LIMIT 1`,
    [entrada.afiliadoId],
  );
  if (cad[0]) {
    const legado = entrada.plataforma === "perfectpay" ? cad[0].codigo_perfectpay : cad[0].codigo;
    if (legado) return { codigo: legado, origem: "cadastro" };
  }
  return { codigo: "", origem: "nenhum" };
}

/**
 * Buracos: slots que têm checkout cadastrado mas o afiliado não tem código
 * próprio. É o que a tela do afiliado lista para ser preenchido.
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
  return rows.map((r) => ({
    funil: r.funil,
    idioma: r.idioma,
    slot: normalizarSlot(r.slot),
    plataforma: plataformaDoLink(r.link),
  }));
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
