import { sql } from "./db";
import { garantirSchema } from "./schema";
import { codigosDoAfiliado } from "./consulta-vendas";
import { funisDoAfiliado } from "./afiliado-funis";
import {
  STATUS_PAGO_CONQUISTA,
  TETO_EMBLEMA_BYTES,
  conquistaCumprida,
  emblemaValido,
  faltaConquista,
  ordenarProximos,
  percentualConquista,
  vendaContaNoFunil,
} from "./conquistas-calculo";
import {
  diaDaVenda,
  janelaDoDesafio,
  rotuloPeriodoDesafio,
  vendaNoIntervalo,
  type PeriodoDesafio,
} from "./conquistas-periodo";

export type TipoConquista = "marco" | "desafio";

export type CatalogoMarco = {
  id: number;
  nome: string;
  valor: number;
  ativo: boolean;
};

export type CatalogoDesafio = {
  id: number;
  nome: string;
  valor: number;
  funil: string;
  funilNome: string;
  periodo: PeriodoDesafio;
  ativo: boolean;
};

export type ItemConquista = {
  tipo: TipoConquista;
  id: number;
  nome: string;
  valor: number;
  atual: number;
  falta: number;
  percentual: number;
  cumprida: boolean;
  funil?: string;
  funilNome?: string;
  periodo?: PeriodoDesafio;
  periodoRotulo?: string;
  janelaRotulo?: string;
  emblemaUrl: string;
};

export type PainelConquistasAfiliado = {
  temCodigo: boolean;
  cumpridas: ItemConquista[];
  proximas: ItemConquista[];
};

export type LinhaDesafioAdmin = {
  afiliadoId: number;
  afiliadoNome: string | null;
  afiliadoEmail: string;
  afiliadoAtivo: boolean;
  desafioId: number;
  desafioNome: string;
  valor: number;
  atual: number;
  falta: number;
  percentual: number;
  cumprida: boolean;
  funil: string;
  funilNome: string;
  funilLiberado: boolean;
  periodo: PeriodoDesafio;
  periodoRotulo: string;
  janelaRotulo: string;
  emblemaUrl: string;
};

type VendaProgresso = {
  codigo: string | null;
  funil: string | null;
  comissao: string | number;
  criado_em: Date | string;
};

function numero(v: unknown) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function emblemaUrl(tipo: TipoConquista, id: number) {
  return `/api/conquistas/emblema/${tipo}/${id}`;
}

function montarItem(
  base: Omit<ItemConquista, "falta" | "percentual" | "cumprida" | "emblemaUrl">,
): ItemConquista {
  return {
    ...base,
    falta: faltaConquista(base.atual, base.valor),
    percentual: percentualConquista(base.atual, base.valor),
    cumprida: conquistaCumprida(base.atual, base.valor),
    emblemaUrl: emblemaUrl(base.tipo, base.id),
  };
}

async function vendasPagasDosCodigos(codigos: string[]): Promise<VendaProgresso[]> {
  if (!codigos.length) return [];
  return sql<VendaProgresso>(
    `SELECT codigo, funil, comissao, criado_em
       FROM vendas
      WHERE codigo = ANY($1::text[])
        AND status = ANY($2::text[])`,
    [codigos, [...STATUS_PAGO_CONQUISTA]],
  );
}

function somaComissao(vendas: VendaProgresso[], filtro?: (v: VendaProgresso) => boolean) {
  return vendas.reduce((s, v) => (filtro && !filtro(v) ? s : s + numero(v.comissao)), 0);
}

async function slugsDosFunis() {
  const rows = await sql<{ id: string }>(`SELECT id FROM funis`);
  return new Set(rows.map((r) => r.id));
}

function codigosPorFunil(rows: Array<{ codigo: string; funil: string }>) {
  const mapa = new Map<string, Set<string>>();
  for (const r of rows) {
    const set = mapa.get(r.funil) || new Set<string>();
    set.add(r.codigo);
    mapa.set(r.funil, set);
  }
  return mapa;
}

function funisPorCodigo(rows: Array<{ codigo: string; funil: string }>) {
  const mapa = new Map<string, Set<string>>();
  for (const r of rows) {
    const set = mapa.get(r.codigo) || new Set<string>();
    set.add(r.funil);
    mapa.set(r.codigo, set);
  }
  return mapa;
}

function vendaDoDesafio(
  venda: VendaProgresso,
  desafioFunil: string,
  slugs: Set<string>,
  porFunil: Map<string, Set<string>>,
  porCodigo: Map<string, Set<string>>,
) {
  const codigo = String(venda.codigo || "").trim();
  return vendaContaNoFunil({
    funilVenda: venda.funil,
    codigo,
    funilDesafio: desafioFunil,
    slugsFunil: slugs,
    codigosDoFunil: porFunil.get(desafioFunil) || new Set(),
    funisDoCodigo: porCodigo.get(codigo) || new Set(),
  });
}

export async function listarMarcosCatalogo(soAtivos = false): Promise<CatalogoMarco[]> {
  await garantirSchema();
  const rows = await sql<{ id: number; nome: string; valor: string; ativo: boolean }>(
    `SELECT id, nome, valor, ativo FROM marcos
      ${soAtivos ? "WHERE ativo = true" : ""}
      ORDER BY valor, nome`,
  );
  return rows.map((r) => ({ id: Number(r.id), nome: r.nome, valor: numero(r.valor), ativo: Boolean(r.ativo) }));
}

export async function listarDesafiosCatalogo(soAtivos = false): Promise<CatalogoDesafio[]> {
  await garantirSchema();
  const rows = await sql<{
    id: number;
    nome: string;
    valor: string;
    funil: string;
    funil_nome: string | null;
    periodo: PeriodoDesafio;
    ativo: boolean;
  }>(
    `SELECT d.id, d.nome, d.valor, d.funil, f.nome AS funil_nome, d.periodo, d.ativo
       FROM desafios d
       LEFT JOIN funis f ON f.id = d.funil
      ${soAtivos ? "WHERE d.ativo = true" : ""}
      ORDER BY d.periodo, f.nome, d.valor, d.nome`,
  );
  return rows.map((r) => ({
    id: Number(r.id),
    nome: r.nome,
    valor: numero(r.valor),
    funil: r.funil,
    funilNome: r.funil_nome || r.funil,
    periodo: r.periodo,
    ativo: Boolean(r.ativo),
  }));
}

export async function conquistasDoAfiliado(afiliadoId: number, agora = new Date()): Promise<PainelConquistasAfiliado> {
  await garantirSchema();
  const [codigos, funis, marcos, desafios, slugs, mapaCodigos] = await Promise.all([
    codigosDoAfiliado(afiliadoId),
    funisDoAfiliado(afiliadoId),
    listarMarcosCatalogo(true),
    listarDesafiosCatalogo(true),
    slugsDosFunis(),
    sql<{ codigo: string; funil: string }>(
      `SELECT codigo, funil FROM afiliado_codigos
        WHERE afiliado_id = $1 AND codigo IS NOT NULL AND btrim(codigo) <> ''`,
      [afiliadoId],
    ),
  ]);
  const liberados = new Map(funis.map((f) => [f.id, f.nome]));
  const porFunil = codigosPorFunil(mapaCodigos);
  const porCodigo = funisPorCodigo(mapaCodigos);
  const vendas = await vendasPagasDosCodigos(codigos);
  const itens: ItemConquista[] = [];

  for (const marco of marcos) {
    itens.push(
      montarItem({
        tipo: "marco",
        id: marco.id,
        nome: marco.nome,
        valor: marco.valor,
        atual: somaComissao(vendas),
      }),
    );
  }

  for (const desafio of desafios) {
    if (!liberados.has(desafio.funil)) continue;
    const janela = janelaDoDesafio(desafio.periodo, agora);
    const atual = somaComissao(vendas, (v) => {
      if (!vendaDoDesafio(v, desafio.funil, slugs, porFunil, porCodigo)) return false;
      return vendaNoIntervalo(diaDaVenda(v.criado_em), janela.de, janela.ate);
    });
    itens.push(
      montarItem({
        tipo: "desafio",
        id: desafio.id,
        nome: desafio.nome,
        valor: desafio.valor,
        atual,
        funil: desafio.funil,
        funilNome: liberados.get(desafio.funil) || desafio.funilNome,
        periodo: desafio.periodo,
        periodoRotulo: rotuloPeriodoDesafio(desafio.periodo),
        janelaRotulo: janela.rotulo,
      }),
    );
  }

  return {
    temCodigo: codigos.length > 0,
    cumpridas: itens.filter((i) => i.cumprida).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    proximas: ordenarProximos(itens.filter((i) => !i.cumprida)),
  };
}

export async function desafiosPorAfiliado(agora = new Date()): Promise<LinhaDesafioAdmin[]> {
  await garantirSchema();
  const desafios = await listarDesafiosCatalogo(true);
  if (!desafios.length) return [];

  const [afiliados, codigos, liberacoes, slugs] = await Promise.all([
    sql<{ id: number; nome: string | null; email: string; ativo: boolean }>(
      `SELECT id, nome, email, ativo FROM afiliados ORDER BY nome NULLS LAST, email`,
    ),
    sql<{ afiliado_id: number; codigo: string; funil: string }>(
      `SELECT afiliado_id, codigo, funil FROM afiliado_codigos
        WHERE codigo IS NOT NULL AND btrim(codigo) <> ''`,
    ),
    sql<{ afiliado_id: number; funil: string }>(
      `SELECT afiliado_id, funil FROM afiliado_funis WHERE liberado = true`,
    ),
    slugsDosFunis(),
  ]);

  const todosCodigos = [...new Set(codigos.map((c) => c.codigo))];
  const vendas = await vendasPagasDosCodigos(todosCodigos);
  const dono = new Map<string, number>();
  for (const c of codigos) {
    if (!dono.has(c.codigo)) dono.set(c.codigo, Number(c.afiliado_id));
  }
  const vendasPorAfiliado = new Map<number, VendaProgresso[]>();
  for (const v of vendas) {
    const id = v.codigo ? dono.get(v.codigo) : undefined;
    if (!id) continue;
    const lista = vendasPorAfiliado.get(id) || [];
    lista.push(v);
    vendasPorAfiliado.set(id, lista);
  }
  const funilLiberado = new Set(liberacoes.map((l) => `${l.afiliado_id}:${l.funil}`));
  const codigosDoAfiliadoFunil = new Map<string, Set<string>>();
  const funisDoAfiliadoCodigo = new Map<string, Set<string>>();
  for (const c of codigos) {
    const chaveFunil = `${c.afiliado_id}:${c.funil}`;
    const setFunil = codigosDoAfiliadoFunil.get(chaveFunil) || new Set<string>();
    setFunil.add(c.codigo);
    codigosDoAfiliadoFunil.set(chaveFunil, setFunil);
    const chaveCodigo = `${c.afiliado_id}:${c.codigo}`;
    const setCodigo = funisDoAfiliadoCodigo.get(chaveCodigo) || new Set<string>();
    setCodigo.add(c.funil);
    funisDoAfiliadoCodigo.set(chaveCodigo, setCodigo);
  }

  const linhas: LinhaDesafioAdmin[] = [];
  for (const a of afiliados) {
    const vendasAf = vendasPorAfiliado.get(Number(a.id)) || [];
    for (const desafio of desafios) {
      const janela = janelaDoDesafio(desafio.periodo, agora);
      const atual = somaComissao(vendasAf, (v) => {
        const codigo = String(v.codigo || "").trim();
        if (
          !vendaContaNoFunil({
            funilVenda: v.funil,
            codigo,
            funilDesafio: desafio.funil,
            slugsFunil: slugs,
            codigosDoFunil: codigosDoAfiliadoFunil.get(`${a.id}:${desafio.funil}`) || new Set(),
            funisDoCodigo: funisDoAfiliadoCodigo.get(`${a.id}:${codigo}`) || new Set(),
          })
        ) {
          return false;
        }
        return vendaNoIntervalo(diaDaVenda(v.criado_em), janela.de, janela.ate);
      });
      const item = montarItem({
        tipo: "desafio",
        id: desafio.id,
        nome: desafio.nome,
        valor: desafio.valor,
        atual,
      });
      linhas.push({
        afiliadoId: Number(a.id),
        afiliadoNome: a.nome,
        afiliadoEmail: a.email,
        afiliadoAtivo: Boolean(a.ativo),
        desafioId: desafio.id,
        desafioNome: desafio.nome,
        valor: desafio.valor,
        atual: item.atual,
        falta: item.falta,
        percentual: item.percentual,
        cumprida: item.cumprida,
        funil: desafio.funil,
        funilNome: desafio.funilNome,
        funilLiberado: funilLiberado.has(`${a.id}:${desafio.funil}`),
        periodo: desafio.periodo,
        periodoRotulo: rotuloPeriodoDesafio(desafio.periodo),
        janelaRotulo: janela.rotulo,
        emblemaUrl: emblemaUrl("desafio", desafio.id),
      });
    }
  }

  return linhas.sort((a, b) => {
    if (a.cumprida !== b.cumprida) return a.cumprida ? 1 : -1;
    if (b.percentual !== a.percentual) return b.percentual - a.percentual;
    const nomeA = a.afiliadoNome || a.afiliadoEmail;
    const nomeB = b.afiliadoNome || b.afiliadoEmail;
    return nomeA.localeCompare(nomeB, "pt-BR") || a.desafioNome.localeCompare(b.desafioNome, "pt-BR");
  });
}

export async function desafiosDoAfiliadoAdmin(afiliadoId: number, agora = new Date()) {
  await garantirSchema();
  const id = Number(afiliadoId) || 0;
  if (!id) return [];
  const desafios = await listarDesafiosCatalogo(true);
  if (!desafios.length) return [];

  const [afiliado, mapaCodigos, liberacoes, slugs] = await Promise.all([
    sql<{ id: number; nome: string | null; email: string; ativo: boolean }>(
      `SELECT id, nome, email, ativo FROM afiliados WHERE id = $1 LIMIT 1`,
      [id],
    ),
    sql<{ codigo: string; funil: string }>(
      `SELECT codigo, funil FROM afiliado_codigos
        WHERE afiliado_id = $1 AND codigo IS NOT NULL AND btrim(codigo) <> ''`,
      [id],
    ),
    sql<{ funil: string }>(
      `SELECT funil FROM afiliado_funis WHERE afiliado_id = $1 AND liberado = true`,
      [id],
    ),
    slugsDosFunis(),
  ]);
  const a = afiliado[0];
  if (!a) return [];

  const porFunil = codigosPorFunil(mapaCodigos);
  const porCodigo = funisPorCodigo(mapaCodigos);
  const vendas = await vendasPagasDosCodigos([...new Set(mapaCodigos.map((c) => c.codigo))]);
  const funilLiberado = new Set(liberacoes.map((l) => l.funil));

  return desafios.map((desafio) => {
    const janela = janelaDoDesafio(desafio.periodo, agora);
    const atual = somaComissao(vendas, (v) => {
      if (!vendaDoDesafio(v, desafio.funil, slugs, porFunil, porCodigo)) return false;
      return vendaNoIntervalo(diaDaVenda(v.criado_em), janela.de, janela.ate);
    });
    const item = montarItem({
      tipo: "desafio",
      id: desafio.id,
      nome: desafio.nome,
      valor: desafio.valor,
      atual,
    });
    return {
      afiliadoId: Number(a.id),
      afiliadoNome: a.nome,
      afiliadoEmail: a.email,
      afiliadoAtivo: Boolean(a.ativo),
      desafioId: desafio.id,
      desafioNome: desafio.nome,
      valor: desafio.valor,
      atual: item.atual,
      falta: item.falta,
      percentual: item.percentual,
      cumprida: item.cumprida,
      funil: desafio.funil,
      funilNome: desafio.funilNome,
      funilLiberado: funilLiberado.has(desafio.funil),
      periodo: desafio.periodo,
      periodoRotulo: rotuloPeriodoDesafio(desafio.periodo),
      janelaRotulo: janela.rotulo,
      emblemaUrl: emblemaUrl("desafio", desafio.id),
    } satisfies LinhaDesafioAdmin;
  });
}

export async function lerEmblema(tipo: TipoConquista, id: number) {
  await garantirSchema();
  const tabela = tipo === "marco" ? "marcos" : "desafios";
  const rows = await sql<{ emblema: Buffer; emblema_mime: string }>(
    `SELECT emblema, emblema_mime FROM ${tabela} WHERE id = $1 LIMIT 1`,
    [id],
  );
  const row = rows[0];
  if (!row?.emblema) return null;
  return { bytes: row.emblema, mime: row.emblema_mime };
}

export async function afiliadoPodeVerEmblema(tipo: TipoConquista, id: number, afiliadoId: number) {
  await garantirSchema();
  if (tipo === "marco") {
    const rows = await sql<{ id: number }>(
      `SELECT id FROM marcos WHERE id = $1 AND ativo = true LIMIT 1`,
      [id],
    );
    return Boolean(rows[0]);
  }
  const rows = await sql<{ id: number }>(
    `SELECT d.id
       FROM desafios d
       JOIN funis f ON f.id = d.funil
       JOIN afiliado_funis af ON af.funil = d.funil
      WHERE d.id = $1
        AND d.ativo = true
        AND f.ativo = true
        AND af.afiliado_id = $2
        AND af.liberado = true
      LIMIT 1`,
    [id, Number(afiliadoId) || 0],
  );
  return Boolean(rows[0]);
}

async function lerArquivoEmblema(arquivo: File | null, obrigatorio: boolean) {
  if (!arquivo || arquivo.size === 0) {
    if (obrigatorio) return { erro: "emblema" as const };
    return { bytes: null, mime: null };
  }
  if (arquivo.size > TETO_EMBLEMA_BYTES) return { erro: "emblema_invalido" as const };
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  const mime = emblemaValido(bytes);
  if (!mime) return { erro: "emblema_invalido" as const };
  return { bytes: Buffer.from(bytes), mime };
}

export async function gravarMarco(entrada: {
  id?: number;
  nome: string;
  valor: number;
  ativo?: boolean;
  emblema?: File | null;
}) {
  await garantirSchema();
  const nome = entrada.nome.trim();
  const valor = Number(entrada.valor);
  if (!nome || !Number.isFinite(valor) || !(valor > 0)) return { ok: false as const, motivo: "dados" };
  const emblema = await lerArquivoEmblema(entrada.emblema || null, !entrada.id);
  if ("erro" in emblema) return { ok: false as const, motivo: emblema.erro };

  if (entrada.id) {
    if (emblema.bytes) {
      await sql(
        `UPDATE marcos SET nome = $2, valor = $3, ativo = $4, emblema = $5, emblema_mime = $6, atualizado_em = now()
          WHERE id = $1`,
        [entrada.id, nome, valor, entrada.ativo !== false, emblema.bytes, emblema.mime],
      );
    } else {
      await sql(
        `UPDATE marcos SET nome = $2, valor = $3, ativo = $4, atualizado_em = now() WHERE id = $1`,
        [entrada.id, nome, valor, entrada.ativo !== false],
      );
    }
    return { ok: true as const, id: entrada.id };
  }

  if (!emblema.bytes || !emblema.mime) return { ok: false as const, motivo: "emblema" };
  const rows = await sql<{ id: number }>(
    `INSERT INTO marcos (nome, valor, emblema, emblema_mime, ativo)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [nome, valor, emblema.bytes, emblema.mime, entrada.ativo !== false],
  );
  return { ok: true as const, id: Number(rows[0].id) };
}

export async function gravarDesafio(entrada: {
  id?: number;
  nome: string;
  valor: number;
  funil: string;
  periodo: string;
  ativo?: boolean;
  emblema?: File | null;
}) {
  await garantirSchema();
  const nome = entrada.nome.trim();
  const valor = Number(entrada.valor);
  const funil = entrada.funil.trim().toLowerCase();
  const periodo = entrada.periodo === "semanal" || entrada.periodo === "mensal" ? entrada.periodo : "";
  if (!nome || !Number.isFinite(valor) || !(valor > 0) || !funil || !periodo) {
    return { ok: false as const, motivo: "dados" };
  }

  const existe = await sql<{ id: string }>(`SELECT id FROM funis WHERE id = $1 LIMIT 1`, [funil]);
  if (!existe[0]) return { ok: false as const, motivo: "funil" };

  const emblema = await lerArquivoEmblema(entrada.emblema || null, !entrada.id);
  if ("erro" in emblema) return { ok: false as const, motivo: emblema.erro };

  if (entrada.id) {
    if (emblema.bytes) {
      await sql(
        `UPDATE desafios
            SET nome = $2, valor = $3, funil = $4, periodo = $5, ativo = $6,
                emblema = $7, emblema_mime = $8, atualizado_em = now()
          WHERE id = $1`,
        [entrada.id, nome, valor, funil, periodo, entrada.ativo !== false, emblema.bytes, emblema.mime],
      );
    } else {
      await sql(
        `UPDATE desafios
            SET nome = $2, valor = $3, funil = $4, periodo = $5, ativo = $6, atualizado_em = now()
          WHERE id = $1`,
        [entrada.id, nome, valor, funil, periodo, entrada.ativo !== false],
      );
    }
    return { ok: true as const, id: entrada.id };
  }

  if (!emblema.bytes || !emblema.mime) return { ok: false as const, motivo: "emblema" };
  const rows = await sql<{ id: number }>(
    `INSERT INTO desafios (nome, valor, funil, periodo, emblema, emblema_mime, ativo)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [nome, valor, funil, periodo, emblema.bytes, emblema.mime, entrada.ativo !== false],
  );
  return { ok: true as const, id: Number(rows[0].id) };
}

export async function desativarConquista(tipo: TipoConquista, id: number) {
  await garantirSchema();
  const tabela = tipo === "marco" ? "marcos" : "desafios";
  await sql(`UPDATE ${tabela} SET ativo = false, atualizado_em = now() WHERE id = $1`, [id]);
  return { ok: true as const };
}
