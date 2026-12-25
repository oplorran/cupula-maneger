import { sql } from "./db";
import { codigoParaSlot, ehUpsell, normalizarSlot } from "./afiliado-codigos";
import { donoDoCodigo } from "./afiliado-identidade";
import { linkDoCheckout, listarCheckoutsDaPagina, listarLinhasDaPagina, type LinhaCheckout } from "./checkout-mapa";
import { anexarParamsCheckout } from "./jornada-url";
import { paginaCadastrada } from "./pagina-mapa";
import { caminhoDeCadastro, normalizarPagina } from "./pagina-funil";
import { aplicarCodigo, plataformaDoLink } from "./plataforma";
import { garantirSchema } from "./schema";

/**
 * Resolve o checkout que a página vai abrir.
 *
 * A página pergunta pelo caminho (`cta.html`) e recebe todos os links daquela
 * página. O botão escolhe pela chave (`basic`, `completo`, `up1`). O código do
 * afiliado continua sendo o daquele produto.
 */

export type PedidoCheckout = {
  funil: string;
  idioma: string;
  slot?: string;
  pagina?: string;
  aff?: string;
  upsell?: boolean;
  query: URLSearchParams;
};

export type OfertaCheckout = {
  ok: boolean;
  status: number;
  motivo?: string;
  funil: string;
  idioma?: string;
  idiomas?: string[];
  slot?: string;
  pagina?: string;
  url?: string;
  plataforma?: string;
  parametro?: string;
  aff_aplicado?: boolean;
  origem_codigo?: "slot" | "nenhum";
  product_code?: string;
  checkout?: { funil: string; idioma: string; produto: string; pagina: string; link: string; product_code?: string };
  aff?: string;
};

type FunilOk = { id: string; idiomas: string[] };

/** `pt-iso` e `es-iso` vendem o mesmo catálogo de `pt` e `es`. */
export function idiomaCanonico(idioma: string): string {
  const i = String(idioma || "en").trim().toLowerCase() || "en";
  if (i === "pt-iso") return "pt";
  if (i === "es-iso") return "es";
  return i;
}

async function funilPublicado(funil: string, idioma: string): Promise<
  | { ok: true; funil: FunilOk; idioma: string }
  | { ok: false; oferta: OfertaCheckout }
> {
  if (!funil) return { ok: false, oferta: { ok: false, status: 400, motivo: "funil", funil } };
  const f = await sql<{ id: string; ativo: boolean; idiomas: string | null }>(
    `SELECT id, ativo, idiomas FROM funis WHERE id = $1 LIMIT 1`,
    [funil],
  );
  if (!f[0] || !f[0].ativo) {
    return { ok: false, oferta: { ok: false, status: 404, motivo: "funil_indisponivel", funil } };
  }
  const publicados = String(f[0].idiomas || "en")
    .split(",")
    .map((i) => i.trim().toLowerCase())
    .filter(Boolean);
  if (!publicados.includes(idioma)) {
    return {
      ok: false,
      oferta: { ok: false, status: 404, motivo: "idioma_indisponivel", funil, idioma, idiomas: publicados },
    };
  }
  return { ok: true, funil: { id: f[0].id, idiomas: publicados }, idioma };
}

async function afiliadoDoPedido(
  aff: string,
  funil: string,
): Promise<{ ok: true; afiliadoId: number } | { ok: false; oferta: OfertaCheckout }> {
  if (!aff) return { ok: true, afiliadoId: 0 };
  const dono = await donoDoCodigo(aff);
  if (!dono) {
    return { ok: false, oferta: { ok: false, status: 404, motivo: "afiliado_desconhecido", funil, aff } };
  }
  const liberado = await sql<{ id: number }>(
    `SELECT id FROM afiliado_funis
      WHERE afiliado_id = $1 AND funil = $2 AND liberado = true LIMIT 1`,
    [dono, funil],
  );
  if (!liberado[0]) {
    return { ok: false, oferta: { ok: false, status: 403, motivo: "funil_nao_liberado", funil, aff } };
  }
  return { ok: true, afiliadoId: dono };
}

async function ofertarLinha(
  linha: LinhaCheckout,
  pedido: { funil: string; idioma: string; afiliadoId: number; upsell: boolean; query: URLSearchParams },
): Promise<OfertaCheckout> {
  const slot = normalizarSlot(linha.produto);
  if (!String(linha.link || "").trim()) {
    return {
      ok: false,
      status: 409,
      motivo: "checkout_vazio",
      funil: pedido.funil,
      idioma: pedido.idioma,
      slot,
      pagina: linha.pagina,
    };
  }
  let codigo = "";
  let origem: "slot" | "nenhum" = "nenhum";
  let plataforma = "";
  if (pedido.afiliadoId) {
    const plat = plataformaDoLink(linha.link);
    plataforma = plat;
    if (plat) {
      const achado = await codigoParaSlot({
        afiliadoId: pedido.afiliadoId,
        funil: pedido.funil,
        idioma: linha.idioma,
        slot,
        plataforma: plat,
      });
      codigo = achado.codigo;
      origem = achado.origem;
    }
    if (!codigo) {
      return {
        ok: false,
        status: 409,
        motivo: plataforma ? "codigo_do_slot" : "plataforma_sem_codigo",
        funil: pedido.funil,
        idioma: pedido.idioma,
        slot,
        pagina: linha.pagina,
        plataforma: plataforma || linha.plataforma,
        parametro: linha.parametro,
        origem_codigo: origem,
      };
    }
  }

  const urlBase = codigo ? aplicarCodigo(linha.link, codigo, pedido.upsell || ehUpsell(slot)) : linha.link;
  return {
    ok: true,
    status: 200,
    funil: pedido.funil,
    idioma: pedido.idioma,
    slot,
    pagina: linha.pagina,
    url: anexarParamsCheckout(urlBase, pedido.query),
    plataforma: linha.plataforma,
    parametro: linha.parametro,
    aff_aplicado: Boolean(codigo),
    origem_codigo: origem,
    product_code: String(linha.product_code || "").trim().toUpperCase() || undefined,
    checkout: {
      funil: linha.funil,
      idioma: linha.idioma,
      produto: linha.produto,
      pagina: linha.pagina,
      link: linha.link,
      product_code: String(linha.product_code || "").trim().toUpperCase() || undefined,
    },
  };
}

export async function resolverCheckout(pedido: PedidoCheckout): Promise<OfertaCheckout> {
  await garantirSchema().catch(() => {});
  const funil = String(pedido.funil || "").trim().toLowerCase();
  const idioma = idiomaCanonico(pedido.idioma || "en");
  const pagina = pedido.pagina ? normalizarPagina(pedido.pagina) : "";
  const slotBruto = String(pedido.slot || "").trim();
  const aff = String(pedido.aff || "").trim();

  const funilOk = await funilPublicado(funil, idioma);
  if (!funilOk.ok) return funilOk.oferta;

  const affOk = await afiliadoDoPedido(aff, funil);
  if (!affOk.ok) return affOk.oferta;

  if (pagina && !(await paginaCadastrada(funil, pagina))) {
    return {
      ok: false,
      status: 404,
      motivo: "pagina_nao_cadastrada",
      funil,
      idioma: funilOk.idioma,
      slot: slotBruto ? normalizarSlot(slotBruto) : undefined,
      pagina,
    };
  }

  let linha: LinhaCheckout | null = null;
  if (slotBruto) {
    linha = await linkDoCheckout(funil, funilOk.idioma, normalizarSlot(slotBruto));
    if (linha && pagina && linha.pagina !== pagina) {
      return {
        ok: false,
        status: 404,
        motivo: "checkout_fora_da_pagina",
        funil,
        idioma: funilOk.idioma,
        slot: normalizarSlot(slotBruto),
        pagina,
      };
    }
  } else if (pagina) {
    const daPagina = await listarCheckoutsDaPagina(funil, funilOk.idioma, pagina);
    if (daPagina.length === 1) linha = daPagina[0];
    else if (daPagina.length > 1) {
      return { ok: false, status: 400, motivo: "precisa_slot", funil, idioma: funilOk.idioma, pagina };
    } else {
      const cadastradas = await listarLinhasDaPagina(funil, funilOk.idioma, pagina);
      if (cadastradas.length && cadastradas.every((item) => !String(item.link || "").trim())) {
        return {
          ok: false,
          status: 409,
          motivo: "checkout_vazio",
          funil,
          idioma: funilOk.idioma,
          pagina,
        };
      }
    }
  } else {
    linha = await linkDoCheckout(funil, funilOk.idioma, "front");
  }

  if (!linha) {
    return {
      ok: false,
      status: 404,
      motivo: "checkout_nao_encontrado",
      funil,
      idioma: funilOk.idioma,
      slot: slotBruto ? normalizarSlot(slotBruto) : undefined,
      pagina: pagina || undefined,
    };
  }

  if (!pagina && linha.pagina && !(await paginaCadastrada(funil, linha.pagina))) {
    return {
      ok: false,
      status: 404,
      motivo: "pagina_nao_cadastrada",
      funil,
      idioma: funilOk.idioma,
      slot: linha.produto,
      pagina: linha.pagina,
    };
  }

  return ofertarLinha(linha, {
    funil,
    idioma: funilOk.idioma,
    afiliadoId: affOk.afiliadoId,
    upsell: Boolean(pedido.upsell),
    query: pedido.query,
  });
}

export async function resolverCheckoutsDaPagina(pedido: PedidoCheckout): Promise<{
  ok: boolean;
  status: number;
  motivo?: string;
  funil: string;
  idioma?: string;
  idiomas?: string[];
  pagina?: string;
  aff?: string;
  checkouts: OfertaCheckout[];
}> {
  await garantirSchema().catch(() => {});
  const funil = String(pedido.funil || "").trim().toLowerCase();
  const idioma = idiomaCanonico(pedido.idioma || "en");
  const pagina = caminhoDeCadastro(pedido.pagina || "") || "";
  const aff = String(pedido.aff || "").trim();

  if (!pedido.pagina || !pagina) {
    return { ok: false, status: 400, motivo: "pagina", funil, checkouts: [] };
  }

  const funilOk = await funilPublicado(funil, idioma);
  if (!funilOk.ok) {
    return { ...funilOk.oferta, checkouts: [] };
  }

  const affOk = await afiliadoDoPedido(aff, funil);
  if (!affOk.ok) {
    return { ...affOk.oferta, checkouts: [] };
  }

  if (!(await paginaCadastrada(funil, pagina))) {
    return {
      ok: false,
      status: 404,
      motivo: "pagina_nao_cadastrada",
      funil,
      idioma: funilOk.idioma,
      pagina,
      checkouts: [],
    };
  }

  const linhas = await listarLinhasDaPagina(funil, funilOk.idioma, pagina);
  if (!linhas.length) {
    return {
      ok: false,
      status: 404,
      motivo: "checkout_nao_encontrado",
      funil,
      idioma: funilOk.idioma,
      pagina,
      checkouts: [],
    };
  }

  const checkouts: OfertaCheckout[] = [];
  for (const linha of linhas) {
    checkouts.push(
      await ofertarLinha(linha, {
        funil,
        idioma: funilOk.idioma,
        afiliadoId: affOk.afiliadoId,
        upsell: Boolean(pedido.upsell) || ehUpsell(linha.produto),
        query: pedido.query,
      }),
    );
  }

  if (checkouts.every((item) => item.motivo === "checkout_vazio")) {
    return {
      ok: false,
      status: 409,
      motivo: "checkout_vazio",
      funil,
      idioma: funilOk.idioma,
      pagina,
      checkouts,
    };
  }

  return {
    ok: true,
    status: 200,
    funil,
    idioma: funilOk.idioma,
    pagina,
    checkouts,
  };
}
