import { diaCivilNoFuso, somarDiasIso } from "./analise-pais.ts";
import { FUSO_VENDAS } from "./filtro-vendas.ts";

export type PeriodoDesafio = "semanal" | "mensal";

export type JanelaConquista = {
  de: string;
  ate: string;
  rotulo: string;
};

function partesIso(dia: string) {
  const [ano, mes, d] = dia.split("-").map(Number);
  return { ano, mes, d };
}

function ultimoDiaDoMes(ano: number, mes: number) {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

/** 0 = domingo … 6 = sábado, no dia civil informado. */
function diaDaSemanaIso(dia: string) {
  const { ano, mes, d } = partesIso(dia);
  return new Date(Date.UTC(ano, mes - 1, d)).getUTCDay();
}

export function diaDaVenda(criadoEm: Date | string, fuso = FUSO_VENDAS) {
  return diaCivilNoFuso(criadoEm instanceof Date ? criadoEm : new Date(criadoEm), fuso);
}

export function vendaNoIntervalo(dia: string, de: string, ate: string) {
  return dia >= de && dia <= ate;
}

/** Semana civil de segunda a domingo, no fuso das vendas. */
export function semanaCivilConquista(agora = new Date()): JanelaConquista {
  const hoje = diaCivilNoFuso(agora, FUSO_VENDAS);
  const dow = diaDaSemanaIso(hoje);
  const desdeSegunda = (dow + 6) % 7;
  const de = somarDiasIso(hoje, -desdeSegunda);
  const ate = somarDiasIso(de, 6);
  return {
    de,
    ate,
    rotulo: `Semana de ${formatarDiaCurto(de)} a ${formatarDiaCurto(ate)}`,
  };
}

/** Mês civil corrente, do dia 1 ao último dia, no fuso das vendas. */
export function mesCivilConquista(agora = new Date()): JanelaConquista {
  const hoje = diaCivilNoFuso(agora, FUSO_VENDAS);
  const { ano, mes } = partesIso(hoje);
  const de = `${hoje.slice(0, 7)}-01`;
  const ate = `${hoje.slice(0, 7)}-${String(ultimoDiaDoMes(ano, mes)).padStart(2, "0")}`;
  const rotuloMes = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(ano, mes - 1, 1)));
  return { de, ate, rotulo: rotuloMes };
}

export function janelaDoDesafio(periodo: PeriodoDesafio, agora = new Date()): JanelaConquista {
  return periodo === "semanal" ? semanaCivilConquista(agora) : mesCivilConquista(agora);
}

export function formatarDiaCurto(dia: string) {
  const { ano, mes, d } = partesIso(dia);
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(ano, mes - 1, d)));
}

export function rotuloPeriodoDesafio(periodo: PeriodoDesafio) {
  return periodo === "semanal" ? "Semanal" : "Mensal";
}
