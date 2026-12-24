import { checkoutsDoAfiliado, type CheckoutDoAfiliado } from "./afiliado-checkouts";
import { linkDeEntrada, type FunilLiberado } from "./afiliado-funis";
import { sql } from "./db";
import { pixelDoCard } from "./pixel-produto";
import { garantirSchema } from "./schema";

export type DominioDoCard = {
  host: string;
  status: string;
  nameservers: string[];
  dns: string;
};

export type CardProdutoAfiliado = {
  funil: string;
  funilNome: string;
  idioma: string;
  entrada: string;
  previa: string;
  hostAtivo: string;
  pixelId: string;
  tokenSalvo: boolean;
  productCodes: string[];
  slotsSemCodigo: number;
  dominio: DominioDoCard | null;
  checkouts: CheckoutDoAfiliado[];
};

function comPrevia(url: string): string {
  if (!url) return "";
  try {
    const u = new URL(url);
    u.searchParams.set("previa", "1");
    return u.toString();
  } catch {
    return url;
  }
}

function entradaNoHost(entrada: string, host: string): string {
  if (!entrada || !host) return entrada;
  try {
    const u = new URL(entrada);
    u.protocol = "https:";
    u.host = host;
    return u.toString();
  } catch {
    return entrada;
  }
}

export async function produtosDoAfiliado(
  afiliadoId: number,
  codigoDivulgacao: string,
): Promise<{ cards: CardProdutoAfiliado[]; checkouts: CheckoutDoAfiliado[]; funis: FunilLiberado[] }> {
  await garantirSchema();
  const { checkouts, funis } = await checkoutsDoAfiliado(afiliadoId, codigoDivulgacao);
  const dominios = await sql<{
    host: string;
    funil: string;
    status: string;
    nameservers: string | null;
    dns: string | null;
  }>(
    `SELECT host, funil, status, nameservers, dns
       FROM afiliado_dominios
      WHERE afiliado_id = $1
      ORDER BY CASE WHEN status = 'ativo' THEN 0 ELSE 1 END, id`,
    [afiliadoId],
  );

  const cards: CardProdutoAfiliado[] = [];
  for (const funil of funis) {
    const idiomas = funil.idiomas.length ? funil.idiomas : ["en"];
    const dominioFunil = dominios.find((d) => d.funil === funil.id) || null;
    const hostAtivo = dominioFunil?.status === "ativo" ? dominioFunil.host : "";
    for (const idioma of idiomas) {
      const pixel = await pixelDoCard(afiliadoId, funil.id, idioma);
      const entradaPadrao = linkDeEntrada(funil.base_url, idioma, codigoDivulgacao, funil.id);
      const entrada = hostAtivo ? entradaNoHost(entradaPadrao, hostAtivo) : entradaPadrao;
      cards.push({
        funil: funil.id,
        funilNome: funil.nome,
        idioma,
        entrada,
        previa: comPrevia(entrada),
        hostAtivo,
        pixelId: pixel.pixelId,
        tokenSalvo: pixel.tokenSalvo,
        productCodes: pixel.productCodes,
        slotsSemCodigo: pixel.slotsSemCodigo,
        dominio: dominioFunil
          ? {
              host: dominioFunil.host,
              status: dominioFunil.status || "pendente",
              nameservers: String(dominioFunil.nameservers || "").split(/\n+/).filter(Boolean),
              dns: dominioFunil.dns || "",
            }
          : null,
        checkouts: checkouts.filter((c) => c.funil === funil.id && c.idioma === idioma),
      });
    }
  }
  return { cards, checkouts, funis };
}

export async function cardsSemPixel(afiliadoId: number, codigoDivulgacao: string): Promise<number> {
  const { cards } = await produtosDoAfiliado(afiliadoId, codigoDivulgacao);
  return cards.filter((c) => c.productCodes.length > 0 && !(c.pixelId && c.tokenSalvo)).length;
}
