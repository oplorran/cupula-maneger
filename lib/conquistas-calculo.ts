export const STATUS_PAGO_CONQUISTA = ["approved", "completed"] as const;
export const TETO_EMBLEMA_BYTES = 256 * 1024;
export const MIMES_EMBLEMA = ["image/png", "image/jpeg", "image/webp"] as const;

export type MimeEmblema = (typeof MIMES_EMBLEMA)[number];

export function dinheiroConquista(valor: number) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");
}

export function percentualConquista(atual: number, meta: number) {
  if (!(meta > 0) || !Number.isFinite(atual)) return 0;
  return Math.min(100, Math.max(0, (atual / meta) * 100));
}

export function conquistaCumprida(atual: number, meta: number) {
  return Number.isFinite(atual) && Number.isFinite(meta) && meta > 0 && atual >= meta;
}

export function faltaConquista(atual: number, meta: number) {
  return Math.max(0, meta - atual);
}

export function ordenarProximos<T extends { percentual: number; atual: number; nome: string }>(itens: T[]) {
  return [...itens].sort((a, b) => {
    if (b.percentual !== a.percentual) return b.percentual - a.percentual;
    if (b.atual !== a.atual) return b.atual - a.atual;
    return a.nome.localeCompare(b.nome, "pt-BR");
  });
}

export function mimeDoEmblema(bytes: Uint8Array): MimeEmblema | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

export function emblemaValido(bytes: Uint8Array) {
  if (!bytes.length || bytes.length > TETO_EMBLEMA_BYTES) return null;
  return mimeDoEmblema(bytes);
}

export function funilDaVenda(funil: string | null | undefined) {
  return String(funil || "")
    .trim()
    .toLowerCase();
}

/**
 * A venda entra no desafio do funil quando `vendas.funil` já é o slug.
 * Se o webhook gravou campanha, PPA ou `perfectpay`, vale o funil do código
 * cadastrado para aquele afiliado. Código repetido em mais de um funil não
 * desempata: a venda suja fica de fora, para não cumprir dois desafios.
 */
export function vendaContaNoFunil(entrada: {
  funilVenda: string | null | undefined;
  codigo: string | null | undefined;
  funilDesafio: string;
  slugsFunil: Set<string>;
  codigosDoFunil: Set<string>;
  funisDoCodigo: Set<string>;
}) {
  const slug = funilDaVenda(entrada.funilVenda);
  if (slug && slug === entrada.funilDesafio) return true;
  if (slug && entrada.slugsFunil.has(slug)) return false;
  const codigo = String(entrada.codigo || "").trim();
  if (!codigo || !entrada.codigosDoFunil.has(codigo)) return false;
  return entrada.funisDoCodigo.size === 1 && entrada.funisDoCodigo.has(entrada.funilDesafio);
}
