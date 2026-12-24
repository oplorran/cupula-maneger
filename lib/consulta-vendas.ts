import { sql } from "./db";
import {
  clausulaVendas,
  filtroAtivo,
  opcoesDeProduto,
  type FiltroVendas,
  type OpcaoProdutoVenda,
} from "./filtro-vendas";
import { garantirSchema } from "./schema";

export type VendaLista = {
  pedido: string;
  codigo: string | null;
  email: string | null;
  nome: string | null;
  produto: string | null;
  product_code: string | null;
  valor: string;
  comissao: string;
  moeda: string;
  status: string;
  evento: string | null;
  funil: string | null;
  idioma: string | null;
  criado_em: string;
  afiliado_nome?: string | null;
};

export type EventoCapiLista = {
  pedido: string;
  event_name: string;
  pixel_id: string | null;
  fb_success: boolean;
  erro: string | null;
  criado_em: string;
};

const COLUNAS = `pedido, codigo, email, nome, produto, product_code, valor, comissao, moeda, status, evento, funil, idioma, criado_em`;

export function vendaParaAfiliado(v: VendaLista) {
  return {
    pedido: v.pedido,
    email: v.email,
    nome: v.nome,
    produto: v.produto,
    product_code: v.product_code,
    valor: v.valor,
    comissao: v.comissao,
    moeda: v.moeda,
    status: v.status,
    funil: v.funil,
    criado_em: v.criado_em,
  };
}

export async function listarVendas(filtro: FiltroVendas): Promise<{ vendas: VendaLista[]; erro?: string }> {
  await garantirSchema();
  const { where, params, erro } = clausulaVendas(filtro);
  if (erro) return { vendas: [], erro };
  const clausula = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const teto = filtroAtivo(filtro) ? 500 : 200;
  const vendas = await sql<VendaLista>(
    `SELECT ${COLUNAS} FROM vendas ${clausula} ORDER BY criado_em DESC LIMIT ${teto}`,
    params,
  );
  if (filtro.codigos) return { vendas };
  return { vendas: await anexarNomeAfiliado(vendas) };
}

async function anexarNomeAfiliado(vendas: VendaLista[]): Promise<VendaLista[]> {
  const codigos = [...new Set(vendas.map((v) => String(v.codigo || "").trim().toLowerCase()).filter(Boolean))];
  if (!codigos.length) return vendas.map((v) => ({ ...v, afiliado_nome: null }));
  const rows = await sql<{ codigo: string; nome: string | null; email: string | null }>(
    `SELECT DISTINCT ON (lower(c.codigo))
            lower(c.codigo) AS codigo,
            a.nome,
            a.email
       FROM afiliado_codigos c
       JOIN afiliados a ON a.id = c.afiliado_id
      WHERE lower(c.codigo) = ANY($1::text[])
      ORDER BY lower(c.codigo), c.id`,
    [codigos],
  );
  const mapa = new Map(rows.map((r) => [r.codigo, r]));
  return vendas.map((v) => {
    const chave = String(v.codigo || "").trim().toLowerCase();
    const dono = chave ? mapa.get(chave) : undefined;
    const nome = String(dono?.nome || "").trim() || String(dono?.email || "").trim() || null;
    return { ...v, afiliado_nome: nome };
  });
}

export async function eventosDasVendas(pedidos: string[]): Promise<EventoCapiLista[]> {
  if (!pedidos.length) return [];
  return sql<EventoCapiLista>(
    `SELECT pedido, event_name, pixel_id, fb_success, erro, criado_em
       FROM capi_event_logs
      WHERE pedido = ANY($1)
      ORDER BY criado_em`,
    [pedidos],
  );
}

export async function produtosDasVendas(codigos?: string[]): Promise<OpcaoProdutoVenda[]> {
  await garantirSchema();
  if (codigos && !codigos.length) return [];
  const rows = codigos
    ? await sql<{ product_code: string | null; produto: string | null }>(
        `SELECT DISTINCT product_code, produto FROM vendas WHERE codigo = ANY($1::text[])`,
        [codigos],
      )
    : await sql<{ product_code: string | null; produto: string | null }>(
        `SELECT DISTINCT product_code, produto FROM vendas`,
      );
  return opcoesDeProduto(rows);
}

export async function codigosDoAfiliado(afiliadoId: number): Promise<string[]> {
  const id = Number(afiliadoId) || 0;
  if (!id) return [];
  const rows = await sql<{ codigo: string }>(
    `SELECT DISTINCT codigo FROM afiliado_codigos WHERE afiliado_id = $1 AND codigo IS NOT NULL AND btrim(codigo) <> ''`,
    [id],
  );
  return rows.map((r) => r.codigo);
}
