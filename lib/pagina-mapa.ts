import { sql } from "./db";
import { garantirSchema } from "./schema";
import { caminhoDeCadastro, nomePadraoDaPagina, ordemPadraoDaPagina } from "./pagina-funil";

/**
 * Catálogo de páginas do funil. O caminho é o mesmo `data-pagina` do HTML
 * (`cta.html`, `upsell/up1`). O checkout só entra numa página já cadastrada.
 */

export type LinhaPagina = {
  funil: string;
  caminho: string;
  nome: string;
  ordem: number;
  checkouts: number;
};

type RowPagina = {
  funil: string;
  caminho: string;
  nome: string;
  ordem: number;
  checkouts: number;
};

function daLinha(r: RowPagina): LinhaPagina {
  return {
    funil: r.funil,
    caminho: r.caminho,
    nome: r.nome || r.caminho,
    ordem: Number(r.ordem) || 0,
    checkouts: Number(r.checkouts) || 0,
  };
}

export async function listarPaginas(funil: string): Promise<LinhaPagina[]> {
  await garantirSchema();
  const id = String(funil || "").trim().toLowerCase();
  if (!id) return [];
  const rows = await sql<RowPagina>(
    `SELECT p.funil, p.caminho, p.nome, p.ordem,
            (SELECT count(*) FROM checkout_links c
              WHERE c.funil = p.funil AND c.pagina = p.caminho AND c.link <> '')::int AS checkouts
       FROM funil_paginas p
      WHERE p.funil = $1
      ORDER BY p.ordem, p.caminho`,
    [id],
  );
  return rows.map(daLinha);
}

export async function paginaCadastrada(funil: string, caminho: string): Promise<boolean> {
  await garantirSchema();
  const id = String(funil || "").trim().toLowerCase();
  const pag = caminhoDeCadastro(caminho);
  if (!id || !pag) return false;
  const rows = await sql<{ caminho: string }>(
    `SELECT caminho FROM funil_paginas WHERE funil = $1 AND caminho = $2 LIMIT 1`,
    [id, pag],
  );
  return Boolean(rows[0]);
}

export async function salvarPagina(entrada: {
  funil: string;
  caminho: string;
  nome?: string;
  ordem?: number;
  caminhoAtual?: string;
}): Promise<LinhaPagina | null> {
  const funil = String(entrada.funil || "").trim().toLowerCase();
  const caminho = caminhoDeCadastro(entrada.caminho);
  if (!funil || !caminho) return null;
  const nome = String(entrada.nome || "").trim() || nomePadraoDaPagina(caminho);
  const ordem = Number.isFinite(Number(entrada.ordem)) ? Number(entrada.ordem) : ordemPadraoDaPagina(caminho);
  const atual = entrada.caminhoAtual ? caminhoDeCadastro(entrada.caminhoAtual) : caminho;
  await garantirSchema();

  const funilOk = await sql<{ id: string }>(`SELECT id FROM funis WHERE id = $1 LIMIT 1`, [funil]);
  if (!funilOk[0]) return null;

  if (atual && atual !== caminho) {
    const existe = await sql<{ caminho: string }>(
      `SELECT caminho FROM funil_paginas WHERE funil = $1 AND caminho = $2 LIMIT 1`,
      [funil, atual],
    );
    if (!existe[0]) return null;
    const conflito = await sql<{ caminho: string }>(
      `SELECT caminho FROM funil_paginas WHERE funil = $1 AND caminho = $2 LIMIT 1`,
      [funil, caminho],
    );
    if (conflito[0]) return null;
    await sql(
      `UPDATE funil_paginas SET caminho = $3, nome = $4, ordem = $5, atualizado_em = now()
        WHERE funil = $1 AND caminho = $2`,
      [funil, atual, caminho, nome, ordem],
    );
    await sql(`UPDATE checkout_links SET pagina = $3, atualizado_em = now() WHERE funil = $1 AND pagina = $2`, [
      funil,
      atual,
      caminho,
    ]);
  } else {
    await sql(
      `INSERT INTO funil_paginas (funil, caminho, nome, ordem)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (funil, caminho) DO UPDATE
         SET nome = EXCLUDED.nome, ordem = EXCLUDED.ordem, atualizado_em = now()`,
      [funil, caminho, nome, ordem],
    );
  }

  const lista = await listarPaginas(funil);
  return lista.find((p) => p.caminho === caminho) || null;
}

export async function apagarPagina(funil: string, caminho: string): Promise<"ok" | "com_checkout" | "ausente"> {
  const id = String(funil || "").trim().toLowerCase();
  const pag = caminhoDeCadastro(caminho);
  if (!id || !pag) return "ausente";
  await garantirSchema();
  const existe = await sql<{ caminho: string }>(
    `SELECT caminho FROM funil_paginas WHERE funil = $1 AND caminho = $2 LIMIT 1`,
    [id, pag],
  );
  if (!existe[0]) return "ausente";
  const ligados = await sql<{ n: number }>(
    `SELECT count(*)::int AS n FROM checkout_links WHERE funil = $1 AND pagina = $2`,
    [id, pag],
  );
  if ((ligados[0]?.n || 0) > 0) return "com_checkout";
  await sql(`DELETE FROM funil_paginas WHERE funil = $1 AND caminho = $2`, [id, pag]);
  return "ok";
}
