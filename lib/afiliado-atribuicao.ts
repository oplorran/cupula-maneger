import { sql } from "./db";
import { garantirSchema } from "./schema";
import { normalizarSlot, plataformaDoCodigo } from "./afiliado-codigos";
import { plataformaDoLink } from "./plataforma";

/**
 * Atribuição: funil + códigos de TODOS os produtos de uma vez.
 *
 * Antes isso eram duas telas — liberar o funil numa, preencher código produto
 * por produto noutra — e dava para chegar ao fim sem perceber que faltava
 * código em algum upsell. Aqui o funil e seus produtos são uma lista só: a
 * pessoa vê tudo que o funil tem, preenche o que precisa e salva de uma vez.
 *
 * Produto é a linha de `checkout_links`: o checkout é quem define plataforma e
 * formato. Produto sem checkout cadastrado não aparece (não há o que vender).
 */

export type ProdutoDoFunil = {
  idioma: string;
  slot: string;
  link: string;
  plataforma: string;
  codigo: string;
};

export type FunilAtribuido = {
  id: string;
  nome: string;
  base_url: string;
  ativo: boolean;
  liberado: boolean;
  produtos: ProdutoDoFunil[];
  /** Produtos que podem vender mas estão sem código — venda perdida silenciosa. */
  faltando: number;
};

export async function atribuicoesDoAfiliado(afiliadoId: number): Promise<FunilAtribuido[]> {
  await garantirSchema();
  const funis = await sql<{ id: string; nome: string; base_url: string; ativo: boolean; liberado: boolean | null }>(
    `SELECT f.id, f.nome, f.base_url, f.ativo, af.liberado
       FROM funis f
       LEFT JOIN afiliado_funis af ON af.funil = f.id AND af.afiliado_id = $1
      ORDER BY f.ordem, f.nome`,
    [Number(afiliadoId) || 0],
  );
  if (!funis.length) return [];

  const slots = await sql<{ funil: string; idioma: string; slot: string; link: string }>(
    `SELECT funil, idioma, produto AS slot, link FROM checkout_links
      WHERE link <> '' ORDER BY funil, idioma, produto`,
  );
  const codigos = await sql<{ funil: string; idioma: string; slot: string; codigo: string }>(
    `SELECT funil, idioma, slot, codigo FROM afiliado_codigos
      WHERE afiliado_id = $1 AND slot <> ''`,
    [Number(afiliadoId) || 0],
  );
  const mapa = new Map(codigos.map((c) => [`${c.funil}|${c.idioma}|${c.slot}`, c.codigo]));

  return funis.map((f) => {
    const produtos = slots
      .filter((s) => s.funil === f.id)
      .map((s) => ({
        idioma: s.idioma,
        slot: normalizarSlot(s.slot),
        link: s.link,
        plataforma: plataformaDoLink(s.link),
        codigo: mapa.get(`${s.funil}|${s.idioma}|${s.slot}`) || "",
      }));
    return {
      id: f.id,
      nome: f.nome,
      base_url: f.base_url,
      ativo: Boolean(f.ativo),
      liberado: Boolean(f.liberado),
      produtos,
      faltando: produtos.filter((p) => p.plataforma !== "" && !p.codigo).length,
    };
  });
}

export type ResultadoAtribuicao =
  | { ok: true; gravados: number; faltando: number }
  | { ok: false; motivo: string; detalhe?: string };

/**
 * Salva a atribuição de UM funil: libera/revoga e grava os códigos informados.
 *
 * Revogar não apaga código (religar não deve exigir redigitar). Código vazio
 * apaga o daquele produto. Formato inválido barra o lote inteiro, para não
 * deixar metade gravada com erro no meio.
 */
export async function salvarAtribuicao(entrada: {
  afiliadoId: number;
  funil: string;
  liberado: boolean;
  codigos: Array<{ idioma: string; slot: string; codigo: string }>;
}): Promise<ResultadoAtribuicao> {
  await garantirSchema();
  const afiliadoId = Number(entrada.afiliadoId) || 0;
  const funil = String(entrada.funil || "").trim().toLowerCase();
  if (!afiliadoId || !funil) return { ok: false, motivo: "dados" };

  const checkouts = await sql<{ idioma: string; slot: string; link: string }>(
    `SELECT idioma, produto AS slot, link FROM checkout_links WHERE funil = $1 AND link <> ''`,
    [funil],
  );
  const linkDe = new Map(checkouts.map((c) => [`${c.idioma}|${normalizarSlot(c.slot)}`, c.link]));

  // Valida tudo antes de gravar.
  const limpos: Array<{ idioma: string; slot: string; codigo: string; plataforma: string }> = [];
  for (const c of entrada.codigos) {
    const idioma = String(c.idioma || "en").trim().toLowerCase();
    const slot = normalizarSlot(c.slot);
    const codigo = String(c.codigo || "").trim().toUpperCase();
    const link = linkDe.get(`${idioma}|${slot}`);
    if (!link) continue;
    if (!codigo) {
      limpos.push({ idioma, slot, codigo: "", plataforma: "" });
      continue;
    }
    const plataforma = plataformaDoLink(link);
    if (!plataforma) return { ok: false, motivo: "plataforma", detalhe: `${idioma}/${slot}` };
    if (plataformaDoCodigo(codigo) !== plataforma) return { ok: false, motivo: "formato", detalhe: `${idioma}/${slot}` };
    limpos.push({ idioma, slot, codigo, plataforma });
  }

  const emUso = await sql<{ codigo: string }>(
    `SELECT DISTINCT codigo FROM afiliado_codigos WHERE afiliado_id <> $1 AND codigo = ANY($2::text[])`,
    [afiliadoId, limpos.filter((l) => l.codigo).map((l) => l.codigo)],
  );
  if (emUso.length) return { ok: false, motivo: "em_uso", detalhe: emUso[0].codigo };

  if (!entrada.liberado) {
    await sql(`DELETE FROM afiliado_funis WHERE afiliado_id = $1 AND funil = $2`, [afiliadoId, funil]);
  } else {
    await sql(
      `INSERT INTO afiliado_funis (afiliado_id, funil, liberado) VALUES ($1,$2,true)
       ON CONFLICT (afiliado_id, funil) DO UPDATE SET liberado = true`,
      [afiliadoId, funil],
    );
  }

  for (const l of limpos) {
    if (!l.codigo) {
      await sql(
        `DELETE FROM afiliado_codigos WHERE afiliado_id = $1 AND funil = $2 AND idioma = $3 AND slot = $4`,
        [afiliadoId, funil, l.idioma, l.slot],
      );
      continue;
    }
    await sql(
      `INSERT INTO afiliado_codigos (afiliado_id, funil, idioma, slot, plataforma, codigo)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (afiliado_id, funil, idioma, slot, plataforma) DO UPDATE SET codigo = EXCLUDED.codigo`,
      [afiliadoId, funil, l.idioma, l.slot, l.plataforma, l.codigo],
    );
  }

  const faltando = limpos.filter((l) => !l.codigo).length;
  return { ok: true, gravados: limpos.filter((l) => l.codigo).length, faltando };
}
