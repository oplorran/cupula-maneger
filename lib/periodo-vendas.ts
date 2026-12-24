import { diaCivilNoFuso, somarDiasIso } from "./analise-pais.ts";
import { dataIsoValida, FUSO_VENDAS } from "./filtro-vendas.ts";

/**
 * Período único das telas de Início e Vendas.
 *
 * Tudo é dia civil em São Paulo. O padrão são os últimos 30 dias, inclusive
 * hoje. A comparação usa o intervalo anterior com a mesma quantidade de dias.
 */

export const DIAS_PADRAO = 30;
export const TETO_DIAS = 366;

export type PresetPeriodo = "hoje" | "7" | "30" | "mes" | "personalizado";

export type PeriodoVendas = {
  de: string;
  ate: string;
  dias: number;
  preset: PresetPeriodo;
  anteriorDe: string;
  anteriorAte: string;
  rotulo: string;
  comparacao: string;
};

export type LeituraPeriodo = {
  periodo: PeriodoVendas;
  erro?: "data_invalida" | "intervalo_invalido" | "periodo_longo" | "data_futura";
};

function utcDeIso(dia: string): number {
  const [ano, mes, d] = dia.split("-").map(Number);
  return Date.UTC(ano, mes - 1, d);
}

export function diasEntre(de: string, ate: string): number {
  return Math.round((utcDeIso(ate) - utcDeIso(de)) / 86_400_000) + 1;
}

export function periodoAnterior(de: string, ate: string): { de: string; ate: string } {
  const dias = diasEntre(de, ate);
  const anteriorAte = somarDiasIso(de, -1);
  return { de: somarDiasIso(anteriorAte, -(dias - 1)), ate: anteriorAte };
}

function formatarDiaCurto(dia: string): string {
  const [ano, mes, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, d, 12)).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  }).replace(".", "");
}

function montar(de: string, ate: string, preset: PresetPeriodo): PeriodoVendas {
  const anterior = periodoAnterior(de, ate);
  const dias = diasEntre(de, ate);
  const rotulo =
    de === ate
      ? formatarDiaCurto(de)
      : `${formatarDiaCurto(de)} – ${formatarDiaCurto(ate)}`;
  return {
    de,
    ate,
    dias,
    preset,
    anteriorDe: anterior.de,
    anteriorAte: anterior.ate,
    rotulo,
    comparacao: `vs ${formatarDiaCurto(anterior.de)} – ${formatarDiaCurto(anterior.ate)}`,
  };
}

export function periodoDoPreset(preset: Exclude<PresetPeriodo, "personalizado">, agora = new Date()): PeriodoVendas {
  const hoje = diaCivilNoFuso(agora, FUSO_VENDAS);
  if (preset === "hoje") return montar(hoje, hoje, "hoje");
  if (preset === "7") return montar(somarDiasIso(hoje, -6), hoje, "7");
  if (preset === "mes") return montar(`${hoje.slice(0, 8)}01`, hoje, "mes");
  return montar(somarDiasIso(hoje, -(DIAS_PADRAO - 1)), hoje, "30");
}

export function detectarPreset(de: string, ate: string, agora = new Date()): PresetPeriodo {
  for (const preset of ["hoje", "7", "30", "mes"] as const) {
    const p = periodoDoPreset(preset, agora);
    if (p.de === de && p.ate === ate) return preset;
  }
  return "personalizado";
}

export function periodoPadrao(agora = new Date()): PeriodoVendas {
  return periodoDoPreset("30", agora);
}

function primeiro(valor: string | string[] | undefined): string {
  if (Array.isArray(valor)) return String(valor[0] || "").trim();
  return String(valor || "").trim();
}

export function lerPeriodoPagina(
  searchParams: { de?: string | string[]; ate?: string | string[] } | undefined,
  agora = new Date(),
): LeituraPeriodo {
  const de = primeiro(searchParams?.de);
  const ate = primeiro(searchParams?.ate);
  const padrao = periodoPadrao(agora);

  if (!de && !ate) return { periodo: padrao };
  if (!de || !ate) return { periodo: padrao, erro: "data_invalida" };
  if (!dataIsoValida(de) || !dataIsoValida(ate)) return { periodo: padrao, erro: "data_invalida" };
  if (de > ate) return { periodo: padrao, erro: "intervalo_invalido" };

  const hoje = diaCivilNoFuso(agora, FUSO_VENDAS);
  if (ate > hoje) return { periodo: padrao, erro: "data_futura" };

  const dias = diasEntre(de, ate);
  if (dias > TETO_DIAS) return { periodo: padrao, erro: "periodo_longo" };

  return { periodo: montar(de, ate, detectarPreset(de, ate, agora)) };
}

export function hrefComPeriodo(caminho: string, periodo: PeriodoVendas): string {
  const u = new URL(caminho, "http://local");
  u.searchParams.set("de", periodo.de);
  u.searchParams.set("ate", periodo.ate);
  return `${u.pathname}${u.search}`;
}

export function mensagemErroPeriodo(erro: LeituraPeriodo["erro"]): string {
  if (erro === "intervalo_invalido") return "A data inicial não pode ser depois da data final.";
  if (erro === "data_futura") return "A data final não pode ser depois de hoje.";
  if (erro === "periodo_longo") return "O intervalo máximo é de 366 dias.";
  if (erro === "data_invalida") return "Informe um intervalo válido, com data inicial e final.";
  return "";
}
