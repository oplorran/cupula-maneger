import { FUSO_VENDAS } from "./filtro-vendas.ts";
import { isoPais, nomePais } from "./paises-iso.ts";

/**
 * Montagem da análise geográfica, sem banco.
 *
 * O teste unitário importa este arquivo direto. A consulta SQL fica em
 * vendas-por-pais.ts, que o runner do Node não resolve sem extensão.
 */

export const DIAS_ANALISE = 30;
export const TOP_PAISES = 4;

export function diaCivilNoFuso(agora: Date, fuso = FUSO_VENDAS): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: fuso,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora);
}

export function somarDiasIso(dia: string, delta: number): string {
  const [ano, mes, diaMes] = dia.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, diaMes + delta)).toISOString().slice(0, 10);
}

function partesNoFuso(instante: Date, fuso: string) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: fuso,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instante);
  const n = (tipo: Intl.DateTimeFormatPartTypes) => Number(partes.find((p) => p.type === tipo)?.value);
  return {
    ano: n("year"),
    mes: n("month"),
    dia: n("day"),
    hora: n("hour"),
    minuto: n("minute"),
    segundo: n("second"),
  };
}

/** Instante UTC da meia-noite civil daquele dia no fuso. */
export function meiaNoiteNoFuso(diaIso: string, fuso = FUSO_VENDAS): Date {
  const [ano, mes, dia] = diaIso.split("-").map(Number);
  let utc = Date.UTC(ano, mes - 1, dia, 0, 0, 0);
  for (let i = 0; i < 4; i++) {
    const p = partesNoFuso(new Date(utc), fuso);
    const comoUtc = Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo);
    const alvo = Date.UTC(ano, mes - 1, dia, 0, 0, 0);
    utc += alvo - comoUtc;
  }
  return new Date(utc);
}

/**
 * Janela civil de `deDias` até `ateDias` atrás, no fuso das vendas.
 * `ateDias = 0` fecha em `agora`; o período anterior fecha na meia-noite
 * em que a janela atual começa.
 */
export function limitesJanelaCivil(
  agora: Date,
  deDias: number,
  ateDias: number,
  fuso = FUSO_VENDAS,
): { inicio: Date; fim: Date } {
  const hoje = diaCivilNoFuso(agora, fuso);
  const inicio = meiaNoiteNoFuso(somarDiasIso(hoje, -(deDias - 1)), fuso);
  const fim = ateDias === 0 ? agora : meiaNoiteNoFuso(somarDiasIso(hoje, -(ateDias - 1)), fuso);
  return { inicio, fim };
}

export type LinhaPais = {
  pais: string | null;
  vendas: number;
  valor: number;
};

export type FatiaPais = {
  chave: string;
  nome: string;
  vendas: number;
  valor: number;
  participacao: number;
};

export type MarcadorGlobo = {
  iso: string;
  vendas: number;
  valor: number;
};

export type AnaliseVendasPais = {
  dias: number;
  totalVendas: number;
  totalValor: number;
  variacao: number | null;
  fatias: FatiaPais[];
  marcadores: MarcadorGlobo[];
  vazio: boolean;
};

export function variacaoPeriodo(atual: number, anterior: number): number | null {
  if (anterior === 0) return null;
  return ((atual - anterior) / anterior) * 100;
}

function participacao(valor: number, total: number): number {
  if (total <= 0) return 0;
  return (valor / total) * 100;
}

export function montarAnalise(
  linhas: LinhaPais[],
  receitaAnterior: number,
  dias = DIAS_ANALISE,
): AnaliseVendasPais {
  const porPais = new Map<string, { vendas: number; valor: number }>();
  let semPaisVendas = 0;
  let semPaisValor = 0;

  for (const linha of linhas) {
    const vendas = Number(linha.vendas) || 0;
    const valor = Number(linha.valor) || 0;
    const iso = isoPais(linha.pais);
    if (!iso) {
      semPaisVendas += vendas;
      semPaisValor += valor;
      continue;
    }
    const atual = porPais.get(iso) || { vendas: 0, valor: 0 };
    atual.vendas += vendas;
    atual.valor += valor;
    porPais.set(iso, atual);
  }

  const paises = [...porPais.entries()]
    .map(([iso, dado]) => ({ iso, ...dado }))
    .sort((a, b) => b.valor - a.valor || b.vendas - a.vendas || a.iso.localeCompare(b.iso));

  const totalVendas = paises.reduce((s, p) => s + p.vendas, 0) + semPaisVendas;
  const totalValor = paises.reduce((s, p) => s + p.valor, 0) + semPaisValor;

  const topo = paises.slice(0, TOP_PAISES);
  const resto = paises.slice(TOP_PAISES);
  const fatias: FatiaPais[] = topo.map((p) => ({
    chave: p.iso,
    nome: nomePais(p.iso),
    vendas: p.vendas,
    valor: p.valor,
    participacao: participacao(p.valor, totalValor),
  }));

  if (resto.length) {
    const vendas = resto.reduce((s, p) => s + p.vendas, 0);
    const valor = resto.reduce((s, p) => s + p.valor, 0);
    fatias.push({
      chave: "OUTROS",
      nome: "Outros",
      vendas,
      valor,
      participacao: participacao(valor, totalValor),
    });
  }

  if (semPaisVendas > 0) {
    fatias.push({
      chave: "SEM_PAIS",
      nome: "Sem país",
      vendas: semPaisVendas,
      valor: semPaisValor,
      participacao: participacao(semPaisValor, totalValor),
    });
  }

  return {
    dias,
    totalVendas,
    totalValor,
    variacao: variacaoPeriodo(totalValor, receitaAnterior),
    fatias,
    marcadores: paises.map((p) => ({ iso: p.iso, vendas: p.vendas, valor: p.valor })),
    vazio: totalVendas === 0,
  };
}
