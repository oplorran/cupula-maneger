import { diaCivilNoFuso } from "./analise-pais.ts";
import { FUSO_VENDAS } from "./filtro-vendas.ts";

export const META_RAYBAN = 50_000;
export const META_MACBOOK = 100_000;

const MES_ISO = /^\d{4}-\d{2}$/;

export type MesCorrida = {
  chave: string;
  de: string;
  ate: string;
  diaDoMes: number;
  diasNoMes: number;
  parcial: boolean;
  rotuloMes: string;
  rotuloParcial: string;
};

export type LinhaCorrida = {
  afiliadoId: number;
  nome: string | null;
  email: string | null;
  nomePublico: string;
  ativo: boolean;
  vendas: number;
  comissao: number;
  ritmo: number;
  posicao: number;
  acimaRayBan: boolean;
};

export type PlacarCorridaDados = {
  mes: MesCorrida;
  linhas: LinhaCorrida[];
  lider: LinhaCorrida | null;
  totalComissao: number;
  naDisputa: number;
  corteRayBan: number;
  primeiroMacbookId: number | null;
  metaRayBan: number;
  metaMacbook: number;
};

export type LinhaPecaCorrida = {
  afiliadoId: number;
  nomePublico: string;
  comissao: number;
  ritmo: number;
  posicao: number;
};

export type PecaCorridaDados = {
  mes: MesCorrida;
  linhas: LinhaPecaCorrida[];
  lider: LinhaPecaCorrida | null;
  totalComissao: number;
  naDisputa: number;
  corteRayBan: number;
  primeiroMacbookId: number | null;
  metaRayBan: number;
  metaMacbook: number;
};

export function pecaCorridaDe(dados: PlacarCorridaDados): PecaCorridaDados {
  const linhas = dados.linhas.map((linha) => ({
    afiliadoId: linha.afiliadoId,
    nomePublico: linha.nomePublico,
    comissao: linha.comissao,
    ritmo: linha.ritmo,
    posicao: linha.posicao,
  }));
  return {
    mes: dados.mes,
    linhas,
    lider: dados.lider
      ? {
          afiliadoId: dados.lider.afiliadoId,
          nomePublico: dados.lider.nomePublico,
          comissao: dados.lider.comissao,
          ritmo: dados.lider.ritmo,
          posicao: dados.lider.posicao,
        }
      : null,
    totalComissao: dados.totalComissao,
    naDisputa: dados.naDisputa,
    corteRayBan: dados.corteRayBan,
    primeiroMacbookId: dados.primeiroMacbookId,
    metaRayBan: dados.metaRayBan,
    metaMacbook: dados.metaMacbook,
  };
}

export function dinheiroCorrida(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function dinheiroCurto(valor: number): string {
  return valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });
}

export function nomePublicoCorrida(nome?: string | null): string {
  const limpo = String(nome || "").trim().replace(/\s+/g, " ");
  if (!limpo) return "Afiliado";
  const partes = limpo.split(" ");
  if (partes.length === 1) return partes[0];
  const inicial = partes[partes.length - 1].charAt(0).toUpperCase();
  return `${partes[0]} ${inicial}.`;
}

export function diasNoMesCivil(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

export function mesAtualCorrida(agora = new Date()): string {
  return diaCivilNoFuso(agora, FUSO_VENDAS).slice(0, 7);
}

export function lerMesCorrida(bruto: string | undefined, agora = new Date()): MesCorrida {
  const hoje = diaCivilNoFuso(agora, FUSO_VENDAS);
  const atual = hoje.slice(0, 7);
  const chave = bruto && MES_ISO.test(bruto) && bruto <= atual ? bruto : atual;
  const [ano, mes] = chave.split("-").map(Number);
  const diasNoMes = diasNoMesCivil(ano, mes);
  const de = `${chave}-01`;
  const ultimo = `${chave}-${String(diasNoMes).padStart(2, "0")}`;
  const parcial = chave === atual;
  const ate = parcial ? hoje : ultimo;
  const diaDoMes = parcial ? Number(hoje.slice(8, 10)) : diasNoMes;
  const rotuloMes = new Date(Date.UTC(ano, mes - 1, 1, 12)).toLocaleDateString("pt-BR", {
    month: "long",
    timeZone: "UTC",
  });
  return {
    chave,
    de,
    ate,
    diaDoMes,
    diasNoMes,
    parcial,
    rotuloMes,
    rotuloParcial: parcial ? `Parcial · dia ${diaDoMes} de ${diasNoMes}` : `Final · ${diasNoMes} de ${diasNoMes}`,
  };
}

export function mesesDisponiveis(agora = new Date(), quantidade = 12): { chave: string; rotulo: string }[] {
  const atual = mesAtualCorrida(agora);
  const [ano0, mes0] = atual.split("-").map(Number);
  const lista: { chave: string; rotulo: string }[] = [];
  for (let i = 0; i < quantidade; i += 1) {
    const data = new Date(Date.UTC(ano0, mes0 - 1 - i, 1, 12));
    const chave = `${data.getUTCFullYear()}-${String(data.getUTCMonth() + 1).padStart(2, "0")}`;
    const rotulo = data.toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
    lista.push({ chave, rotulo });
  }
  return lista;
}

export function ritmoProjetado(comissao: number, diaDoMes: number, diasNoMes: number): number {
  if (diaDoMes <= 0 || diasNoMes <= 0) return 0;
  return (comissao / diaDoMes) * diasNoMes;
}

export function percentualMeta(comissao: number, meta = META_MACBOOK): number {
  if (meta <= 0) return 0;
  return Math.min(100, (comissao / meta) * 100);
}

export function primeiroABaterMeta(
  vendas: { afiliadoId: number; comissao: number }[],
  meta = META_MACBOOK,
): number | null {
  const acumulado = new Map<number, number>();
  for (const venda of vendas) {
    const atual = (acumulado.get(venda.afiliadoId) || 0) + venda.comissao;
    acumulado.set(venda.afiliadoId, atual);
    if (atual >= meta) return venda.afiliadoId;
  }
  return null;
}

export function indiceCorteRayBan(comissoes: number[], meta = META_RAYBAN): number {
  let ultimo = -1;
  for (let i = 0; i < comissoes.length; i += 1) {
    if (comissoes[i] >= meta) ultimo = i;
  }
  if (ultimo < 0 || ultimo === comissoes.length - 1) return -1;
  return ultimo;
}
