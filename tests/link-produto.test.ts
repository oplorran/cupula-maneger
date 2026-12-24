import { test } from "node:test";
import assert from "node:assert/strict";
import { linkDoProduto } from "../lib/link-produto.ts";

/**
 * Link do afiliado.
 *
 * É o ponto onde o dinheiro se decide: o código precisa cair no parâmetro certo
 * da plataforma certa, no slot certo. Um erro aqui não quebra tela — credita a
 * venda para outra pessoa.
 */

test("entrada vai para a raiz do idioma, sem upsell no caminho", () => {
  const l = linkDoProduto("https://funil.exemplo", { idioma: "es", slot: "front", link: "", plataforma: "perfectpay" }, "PPA123");
  assert.equal(l, "https://funil.exemplo/es/?ref=PPA123&src=PPA123");
});

test("slot de plano não tem página própria e cai na entrada", () => {
  const l = linkDoProduto("https://funil.exemplo", { idioma: "en", slot: "basico", link: "", plataforma: "perfectpay" }, "PPA123");
  assert.equal(l, "https://funil.exemplo/en/?ref=PPA123&src=PPA123");
});

test("upsell mantém o slot no caminho", () => {
  const l = linkDoProduto("https://funil.exemplo", { idioma: "en", slot: "up2", link: "", plataforma: "perfectpay" }, "PPA999");
  assert.equal(l, "https://funil.exemplo/en/upsell/up2/?ref=PPA999&src=PPA999");
});

test("credits cuN aponta para a página pública upsell/upN", () => {
  const l = linkDoProduto("https://funil.exemplo", { idioma: "pt", slot: "cu3", link: "", plataforma: "perfectpay" }, "PPA111");
  assert.equal(l, "https://funil.exemplo/pt/upsell/up3/?ref=PPA111&src=PPA111");
});

test("barras sobrando na base não duplicam caminho", () => {
  const l = linkDoProduto("https://funil.exemplo///", { idioma: "en", slot: "front", link: "", plataforma: "perfectpay" }, "PPA1");
  assert.equal(l, "https://funil.exemplo/en/?ref=PPA1&src=PPA1");
});

test("sem código o link sai limpo — e o gateway recusa, por isso a tela bloqueia", () => {
  const l = linkDoProduto("https://funil.exemplo", { idioma: "en", slot: "front", link: "", plataforma: "perfectpay" }, "");
  assert.equal(l, "https://funil.exemplo/en/");
});

test("base vazia devolve vazio em vez de caminho relativo quebrado", () => {
  assert.equal(linkDoProduto("", { idioma: "en", slot: "front", link: "", plataforma: "perfectpay" }, "PPA1"), "");
});

test("código com caractere de URL é escapado", () => {
  const l = linkDoProduto("https://funil.exemplo", { idioma: "en", slot: "front", link: "", plataforma: "perfectpay" }, "a b&c");
  assert.equal(l, "https://funil.exemplo/en/?ref=a%20b%26c&src=a%20b%26c");
});

test("paggins usa o próprio checkout com o parâmetro aff", () => {
  const l = linkDoProduto("https://funil.exemplo", {
    idioma: "en",
    slot: "front",
    link: "https://pay.paggins.com/abc",
    plataforma: "paggins",
  }, "CONTA99");
  assert.equal(l, "https://pay.paggins.com/abc?aff=CONTA99");
});

test("paggins sem código mantém a URL do checkout intacta", () => {
  const base = "https://pay.paggins.com/abc";
  assert.equal(linkDoProduto("https://funil.exemplo", { idioma: "en", slot: "front", link: base, plataforma: "paggins" }, ""), base);
});

test("link Paggins inválido não derruba a geração", () => {
  assert.equal(
    linkDoProduto("https://funil.exemplo", { idioma: "en", slot: "front", link: "nao-e-url", plataforma: "paggins" }, "X1"),
    "nao-e-url",
  );
});

test("cash club frontpv11 abre a VSL, não o quiz", () => {
  const l = linkDoProduto(
    "https://cashlot.pro",
    { idioma: "en", slot: "frontpv11", link: "", plataforma: "perfectpay", funil: "cashclub" },
    "PPA269KQ",
  );
  assert.equal(l, "https://cashlot.pro/en/cta.html?ref=PPA269KQ&src=PPA269KQ");
});

test("cash club front do quiz continua na raiz do idioma", () => {
  const l = linkDoProduto(
    "https://cashlot.pro",
    { idioma: "en", slot: "front", link: "", plataforma: "perfectpay", funil: "cashclub" },
    "PPA269KQ",
  );
  assert.equal(l, "https://cashlot.pro/en/?ref=PPA269KQ&src=PPA269KQ");
});
