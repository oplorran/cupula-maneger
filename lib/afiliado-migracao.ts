import { sql } from "./db";
import { plataformaDoLink } from "./plataforma";
import type { sql as tipoSql } from "./db";

/**
 * Leva o código legado do cadastro (`codigo`, `codigo_perfectpay`) para
 * `afiliado_codigos`, agora POR CHECKOUT.
 *
 * Antes o afiliado tinha UM código, válido para o funil inteiro. Como o código
 * passou a ser do checkout, o legado é copiado para **todo checkout em que o
 * formato dele serve** — dentro dos funis liberados para aquele afiliado — e
 * para mais nenhum. Copiar é o certo: o código antigo valia em qualquer slot,
 * então negar agora seria tirar venda que hoje funciona.
 *
 * Idempotente: só grava onde ainda não há linha.
 */
export async function migrarCodigosLegados(q: typeof sql = sql): Promise<number> {
  // `q` vem de dentro do `criar()` do schema: precisa escrever na MESMA conexão
  // que segura o advisory lock. Usando o pool aqui, a migração pegava uma
  // conexão nova enquanto o pool estava tomado pelos outros processos subindo —
  // worker esperando conexão que ele mesmo segura é deadlock.
  const pendentes = await q<{
    afiliado_id: number;
    funil: string;
    codigo: string | null;
    codigo_perfectpay: string | null;
  }>(
    `SELECT a.id AS afiliado_id, af.funil, a.codigo, a.codigo_perfectpay
       FROM afiliados a
       JOIN afiliado_funis af ON af.afiliado_id = a.id AND af.liberado = true
      WHERE COALESCE(a.codigo, '') <> '' OR COALESCE(a.codigo_perfectpay, '') <> ''`,
  );

  if (!pendentes.length) return 0;

  const checkouts = await q<{ funil: string; idioma: string; produto: string; link: string }>(
    `SELECT funil, idioma, produto, link FROM checkout_links WHERE link <> ''`,
  );

  // Nome de slot não diz qual produto é: `basic`, `basico` e `completo` do mesmo
  // idioma podem ser o MESMO checkout, enquanto `business` é outro. Por isso a
  // cópia do legado segue o LINK, não o nome — no PerfectPay o código é do
  // produto, e copiá-lo para um link diferente é exatamente a venda que não
  // credita. Paggins usa um código para a conta inteira e recebe em tudo.
  const linksDoFront = new Map<string, Set<string>>();
  for (const c of checkouts) {
    if (c.produto !== "front") continue;
    if (!linksDoFront.has(c.funil)) linksDoFront.set(c.funil, new Set());
    linksDoFront.get(c.funil)!.add(c.link);
  }

  let gravados = 0;
  for (const p of pendentes) {
    const legados: Array<[string, "perfectpay" | "paggins"]> = [];
    if (p.codigo_perfectpay) legados.push([p.codigo_perfectpay.trim().toUpperCase(), "perfectpay"]);
    if (p.codigo) legados.push([p.codigo.trim().toUpperCase(), "paggins"]);

    for (const c of checkouts) {
      if (c.funil !== p.funil) continue;
      const plataforma = plataformaDoLink(c.link);
      const par = legados.find(([, dona]) => dona === plataforma);
      if (!par) continue;
      const [codigo, dona] = par;

      // PerfectPay: só no checkout do mesmo produto do código legado.
      if (dona === "perfectpay" && !linksDoFront.get(c.funil)?.has(c.link)) continue;

      await q(
        `INSERT INTO afiliado_codigos (afiliado_id, funil, idioma, slot, plataforma, codigo)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (afiliado_id, funil, idioma, slot, plataforma) DO NOTHING`,
        [Number(p.afiliado_id), c.funil, c.idioma, c.produto, dona, codigo],
      ).catch(() => []);
      gravados++;
    }
  }

  // O coringa (`slot` vazio) não é mais lido: o código agora é do checkout. As
  // linhas ficam para trás só se sobraram de antes; some com elas.
  // Só depois de o código ter sido copiado para os checkouts, para não perder
  // atribuição de quem ainda não foi copiado.
  await q(`DELETE FROM afiliado_codigos WHERE slot = ''`).catch(() => []);

  return gravados;
}

/** Slot válido para gravação manual (evita 'UP 1', 'Front ' etc.). */
export function slotLimpo(v: unknown): string {
  const v2 = String(v || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!v2 || v2 === "produto" || v2 === "principal") return "front";
  return v2;
}
