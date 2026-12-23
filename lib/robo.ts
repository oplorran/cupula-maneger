import { randomBytes } from "node:crypto";
import { donoDoCodigo } from "./afiliado-identidade";
import { sql } from "./db";
import { montarUrlRobo } from "./robo-url";
import { garantirSchema } from "./schema";

export { montarUrlRobo, urlPadraoDoRobo, urlPermitidaDoRobo } from "./robo-url";

/**
 * Sessões do Robô de teste.
 *
 * O painel abre o funil num iframe com `?robo=<sessao>`. O funil então reporta
 * por `postMessage` o que aconteceu (página, foto, eventos de pixel, checkout).
 * A sessão existe para o painel poder CONFERIR o que recebe: sem ela qualquer
 * página poderia postar para qualquer painel, e o `postMessage` da origem vale
 * tanto quanto a sessão que o receptor reconhece.
 *
 * A sessão é curta de propósito: o robô dura um clique, não uma sessão de
 * usuário. O esperado (afiliado, funil, pixel, idioma) é gravado junto, porque
 * é contra ele que o veredito compara — se o iframe escolhesse o alvo sozinho,
 * o teste passaria testando a si mesmo.
 */

/** Validade da sessão: o robô roda em menos de um minuto. */
export const VALIDADE_MINUTOS = 10;

export type SessaoRobo = {
  sessao: string;
  afiliadoId: number | null;
  funil: string;
  idioma: string;
  pixelId: string;
  baseUrl: string;
  alvo: string;
  codigo: string;
  expiraEm: string;
};

/** Sessão opaca e não adivinhável (o id do banco serviria, mas vaza ordem). */
function novaSessao() {
  return randomBytes(12).toString("base64url");
}

/**
 * Abre uma sessão de robô e devolve a URL do iframe já montada.
 *
 * A base vai junto porque é ela que o painel carrega: assim o navegador do
 * afiliado chama o domínio dele (e o pixel do domínio dele), e não o domínio do
 * painel.
 */
export async function abrirSessaoRobo(entrada: {
  afiliadoId: number | null;
  funil: string;
  idioma: string;
  pixelId: string;
  baseUrl: string;
  alvo: string;
  ref?: string;
  urlPedida?: string;
}): Promise<{ sessao: string; url: string; expiraEm: string }> {
  await garantirSchema();
  await expurgarSessoes();

  const sessao = novaSessao();
  const base = String(entrada.baseUrl || "").trim();
  if (!base) throw new Error("funil_sem_base_url");

  const url = montarUrlRobo({
    baseUrl: base,
    idioma: entrada.idioma,
    sessao,
    pixelId: entrada.pixelId,
    alvo: entrada.alvo,
    ref: entrada.ref,
    urlPedida: entrada.urlPedida,
  });

  const [linha] = await sql<{ expira_em: string }>(
    `INSERT INTO robo_sessoes (sessao, afiliado_id, funil, idioma, pixel_id, base_url, alvo, codigo, expira_em)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8, now() + ($9 || ' minutes')::interval)
     RETURNING expira_em`,
    [sessao, entrada.afiliadoId, entrada.funil, entrada.idioma, entrada.pixelId, base, entrada.alvo, entrada.ref || "", String(VALIDADE_MINUTOS)],
  );

  return { sessao, url, expiraEm: linha.expira_em };
}

/**
 * Sessão válida e do dono. Devolve null quando expirou ou é de outro afiliado —
 * sem essa checagem o painel de um afiliado aceitaria postMessage de outro.
 */
export async function sessaoValida(
  sessao: string,
  afiliadoId: number | null,
): Promise<SessaoRobo | null> {
  const s = String(sessao || "").trim();
  if (!s) return null;
  await garantirSchema();
  const rows = await sql<{
    sessao: string;
    afiliado_id: number | null;
    funil: string;
    idioma: string;
    pixel_id: string | null;
    base_url: string;
    alvo: string | null;
    codigo: string | null;
    expira_em: string;
  }>(
    `SELECT sessao, afiliado_id, funil, idioma, pixel_id, base_url, alvo, codigo, expira_em
       FROM robo_sessoes
      WHERE sessao = $1 AND expira_em > now()`,
    [s],
  );
  const linha = rows[0];
  if (!linha) return null;
  // Afiliado informado só vê a própria sessão. Admin (null) vê qualquer uma:
  // sem isso o afiliado 999999 abriria sessão feita pelo admin.
  if (afiliadoId !== null && linha.afiliado_id !== afiliadoId) return null;
  // O SELECT é snake_case e o tipo é camelCase: sem este mapa o veredito
  // compararia o pixel recebido com `undefined` e reprovaria sempre.
  return {
    sessao: linha.sessao,
    afiliadoId: linha.afiliado_id,
    funil: linha.funil,
    idioma: linha.idioma,
    pixelId: String(linha.pixel_id || ""),
    baseUrl: linha.base_url,
    alvo: String(linha.alvo || ""),
    codigo: String(linha.codigo || ""),
    expiraEm: String(linha.expira_em),
  };
}

export async function fecharSessaoRobo(sessao: string) {
  const s = String(sessao || "").trim();
  if (!s) return;
  await sql(`DELETE FROM robo_sessoes WHERE sessao = $1`, [s]).catch(() => []);
}

/** Sessões expiradas não servem para nada e cresceriam sem limite. */
export async function expurgarSessoes() {
  await sql(`DELETE FROM robo_sessoes WHERE expira_em < now() - interval '1 day'`).catch(() => []);
}

export type Veredito = { ok: boolean; motivos: string[]; eventos: string[] };

/**
 * Julga o que o robô reportou.
 *
 * O veredito é sobre PROTOCOLO, não sobre layout: chegou ao checkout, o código
 * do afiliado foi aplicado, o pixel usado é o do domínio. Layout muda toda
 * semana e um veredito visual envelhece rápido.
 */
export async function avaliar(
  esperado: SessaoRobo,
  recebido: { checkout: string; pixels: string[]; capi: string[] },
): Promise<Veredito> {
  const motivos: string[] = [];

  if (!recebido.checkout) motivos.push("não chegou ao checkout");
  else {
    try {
      const u = new URL(recebido.checkout);
      const ref = (u.searchParams.get("ref") || u.searchParams.get("aff") || "").trim();
      // O link de entrada leva a identidade (`AFF-*` ou código legado). O
      // checkout Perfect Pay sai com o PPA daquele produto. Os dois creditam
      // o mesmo afiliado; o veredito aceita qualquer código do dono da sessão.
      if (esperado.codigo) {
        if (!ref) motivos.push("checkout saiu sem o código do afiliado");
        else if (!(await codigoDoAfiliadoDaSessao(esperado, ref))) {
          motivos.push(`checkout saiu com outro código: ${ref}`);
        }
      }
    } catch {
      motivos.push("URL de checkout inválida");
    }
  }

  if (!recebido.pixels.length) motivos.push("nenhum evento de pixel");
  else {
    const outros = recebido.pixels.filter((p) => p !== esperado.pixelId);
    if (outros.length) motivos.push(`pixel diferente do esperado: ${[...new Set(outros)].join(", ")}`);
  }

  const eventos = [...new Set(recebido.capi)];
  if (!eventos.length) motivos.push("nenhum evento enviado ao CAPI");

  return { ok: motivos.length === 0, motivos, eventos };
}

async function codigoDoAfiliadoDaSessao(esperado: SessaoRobo, ref: string): Promise<boolean> {
  const alvo = ref.trim().toUpperCase();
  if (!alvo) return false;
  if (alvo === String(esperado.codigo || "").trim().toUpperCase()) return true;
  if (!esperado.afiliadoId) return false;
  const dono = await donoDoCodigo(alvo);
  return dono === esperado.afiliadoId;
}
