/**
 * Recorte de vendas por data e produto.
 *
 * A lista do painel traz um teto (LIMIT). Filtrar data ou produto só no
 * cliente esconderia venda antiga que nem chegou na página. O recorte
 * entra no SQL, no fuso de São Paulo, para o dia civil bater com o que
 * o produtor e o afiliado leem na tela.
 */

export const FUSO_VENDAS = "America/Sao_Paulo";

const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;

export type OpcaoProdutoVenda = { valor: string; rotulo: string };

export type FiltroVendas = {
  q?: string;
  status?: string;
  funil?: string;
  de?: string;
  ate?: string;
  produto?: string;
  /** Quando presente, restringe às vendas desses códigos de afiliado. */
  codigos?: string[];
};

export function dataIsoValida(valor: string): boolean {
  if (!DATA_ISO.test(valor)) return false;
  const [ano, mes, dia] = valor.split("-").map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

export function chaveProduto(productCode: string | null | undefined, produto: string | null | undefined): string {
  const codigo = String(productCode || "").trim();
  if (codigo) return `c:${codigo}`;
  const nome = String(produto || "").trim();
  return nome ? `n:${nome}` : "n:";
}

export function opcoesDeProduto(
  rows: { product_code?: string | null; produto?: string | null }[],
): OpcaoProdutoVenda[] {
  const mapa = new Map<string, string>();
  for (const r of rows) {
    const valor = chaveProduto(r.product_code, r.produto);
    if (valor === "n:") continue;
    const nome = String(r.produto || "").trim();
    const codigo = String(r.product_code || "").trim();
    const rotulo = nome || codigo;
    const atual = mapa.get(valor);
    if (!atual || atual === codigo) mapa.set(valor, rotulo);
  }
  const opcoes = [...mapa.entries()].map(([valor, rotulo]) => ({ valor, rotulo }));
  const vezes = new Map<string, number>();
  for (const o of opcoes) vezes.set(o.rotulo, (vezes.get(o.rotulo) || 0) + 1);
  return opcoes
    .map((o) => {
      if ((vezes.get(o.rotulo) || 0) < 2) return o;
      if (o.valor.startsWith("c:")) return { ...o, rotulo: `${o.rotulo} · ${o.valor.slice(2)}` };
      return { ...o, rotulo: `${o.rotulo} (sem código)` };
    })
    .sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt-BR"));
}

export function quandoEmSaoPaulo(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).replace("T", " ").slice(0, 19);
  return d.toLocaleString("pt-BR", {
    timeZone: FUSO_VENDAS,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function lerFiltroVendas(u: URL): FiltroVendas {
  return {
    q: String(u.searchParams.get("q") || "").trim().slice(0, 120),
    status: String(u.searchParams.get("status") || "").trim(),
    funil: String(u.searchParams.get("funil") || "").trim(),
    de: String(u.searchParams.get("de") || "").trim(),
    ate: String(u.searchParams.get("ate") || "").trim(),
    produto: String(u.searchParams.get("produto") || "").trim().slice(0, 180),
  };
}

export function filtroAtivo(f: FiltroVendas): boolean {
  return Boolean(f.q || f.status || f.funil || f.de || f.ate || f.produto);
}

export function clausulaVendas(f: FiltroVendas): { where: string[]; params: unknown[]; erro?: string } {
  const where: string[] = [];
  const params: unknown[] = [];

  if (f.codigos) {
    if (!f.codigos.length) {
      where.push("FALSE");
    } else {
      params.push(f.codigos);
      where.push(`codigo = ANY($${params.length}::text[])`);
    }
  }

  if (f.status) {
    params.push(f.status);
    where.push(`status = $${params.length}`);
  }
  if (f.funil) {
    params.push(f.funil);
    where.push(`funil = $${params.length}`);
  }
  if (f.q) {
    params.push(`%${f.q}%`);
    where.push(
      `(pedido ILIKE $${params.length} OR email ILIKE $${params.length} OR nome ILIKE $${params.length} OR produto ILIKE $${params.length} OR codigo ILIKE $${params.length} OR funil ILIKE $${params.length} OR product_code ILIKE $${params.length})`,
    );
  }

  if (f.de) {
    if (!dataIsoValida(f.de)) return { where, params, erro: "data_invalida" };
    params.push(f.de);
    where.push(`criado_em >= (($${params.length}::date)::timestamp AT TIME ZONE '${FUSO_VENDAS}')`);
  }
  if (f.ate) {
    if (!dataIsoValida(f.ate)) return { where, params, erro: "data_invalida" };
    params.push(f.ate);
    where.push(`criado_em < ((($${params.length}::date + 1)::timestamp) AT TIME ZONE '${FUSO_VENDAS}')`);
  }
  if (f.de && f.ate && f.de > f.ate) return { where, params, erro: "intervalo_invalido" };

  if (f.produto) {
    if (f.produto.startsWith("c:") && f.produto.length > 2) {
      params.push(f.produto.slice(2));
      where.push(`btrim(COALESCE(product_code, '')) = $${params.length}`);
    } else if (f.produto.startsWith("n:")) {
      params.push(f.produto.slice(2));
      where.push(
        `(product_code IS NULL OR btrim(product_code) = '') AND btrim(COALESCE(produto, '')) = $${params.length}`,
      );
    } else {
      return { where, params, erro: "produto_invalido" };
    }
  }

  return { where, params };
}
