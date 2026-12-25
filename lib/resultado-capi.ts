/**
 * Resultado de um disparo CAPI na tela de Eventos.
 *
 * Falha não é qualquer `fb_success = false`. Falha só existe quando o afiliado
 * tinha pixel daquele funil/produto na hora, tinha funil e checkout, e mesmo
 * assim a Meta não recebeu.
 */

export const PIXEL_QA_PRODUTOR = "1234567890123456";

export type ResultadoCapi =
  | "aceito"
  | "falha"
  | "afiliado_sem_pixel"
  | "direto"
  | "pixel_qa"
  | "sem_dados";

export type EntradaResultadoCapi = {
  fb_success: boolean;
  pixel_id?: string | null;
  pixel_name?: string | null;
  afiliado_id?: number | null;
  tinha_pixel: boolean;
  tem_funil: boolean;
  tem_checkout: boolean;
};

export function pixelEhQa(pixelId?: string | null, pixelName?: string | null): boolean {
  const id = String(pixelId || "").trim();
  const nome = String(pixelName || "").trim().toLowerCase();
  return id === PIXEL_QA_PRODUTOR || nome === "qa" || nome.includes("qa ");
}

export function classificarResultadoCapi(entrada: EntradaResultadoCapi): ResultadoCapi {
  if (entrada.fb_success) return "aceito";
  const temAfiliado = Boolean(entrada.afiliado_id);
  if (!temAfiliado) {
    return pixelEhQa(entrada.pixel_id, entrada.pixel_name) ? "pixel_qa" : "direto";
  }
  if (!entrada.tinha_pixel) return "afiliado_sem_pixel";
  if (!entrada.tem_funil || !entrada.tem_checkout) return "sem_dados";
  return "falha";
}

export function rotuloResultadoCapi(resultado: ResultadoCapi, recebidos?: number | null): string {
  if (resultado === "aceito") return `aceito · ${recebidos ?? 1}`;
  if (resultado === "falha") return "falha";
  if (resultado === "afiliado_sem_pixel") return "sem pixel";
  if (resultado === "direto") return "direto";
  if (resultado === "pixel_qa") return "QA";
  return "sem dados";
}

export function estadoResultadoCapi(
  resultado: ResultadoCapi,
): "ok" | "erro" | "aviso" | "neutro" | "info" {
  if (resultado === "aceito") return "ok";
  if (resultado === "falha") return "erro";
  if (resultado === "pixel_qa") return "info";
  if (resultado === "direto") return "neutro";
  return "aviso";
}

export function detalheResultadoCapi(resultado: ResultadoCapi): string {
  if (resultado === "aceito") return "A Meta recebeu o evento.";
  if (resultado === "falha") {
    return "O afiliado tinha pixel, funil e checkout, e a Meta não recebeu.";
  }
  if (resultado === "afiliado_sem_pixel") {
    return "O afiliado ainda não tinha pixel daquele funil ou produto na hora do evento.";
  }
  if (resultado === "direto") return "Evento sem afiliado. Não entra como falha de afiliado.";
  if (resultado === "pixel_qa") return "O envio foi ao pixel QA do produtor.";
  return "Faltou dado de funil ou checkout para cobrar o disparo como falha.";
}
