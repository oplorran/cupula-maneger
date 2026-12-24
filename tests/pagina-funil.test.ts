import { test } from "node:test";
import assert from "node:assert/strict";
import { caminhoDeCadastro, normalizarPagina, paginaPadraoDoProduto } from "../lib/pagina-funil.ts";

test("tira idioma e barra do caminho da página", () => {
  assert.equal(normalizarPagina("/en/cta.html"), "cta.html");
  assert.equal(normalizarPagina("/pt/upsell/up1/"), "upsell/up1");
  assert.equal(normalizarPagina("upsell/up1/index.html"), "upsell/up1");
  assert.equal(normalizarPagina("/"), "index.html");
  assert.equal(normalizarPagina(""), "index.html");
});

test("cadastro recusa caminho vazio e grava a forma canônica", () => {
  assert.equal(caminhoDeCadastro(""), null);
  assert.equal(caminhoDeCadastro("   "), null);
  assert.equal(caminhoDeCadastro("/en/cta.html"), "cta.html");
  assert.equal(caminhoDeCadastro("upsell/up1/index.html"), "upsell/up1");
  assert.equal(caminhoDeCadastro("../cta.html"), null);
});

test("produto de upsell cai na página do passo; front do insta cai no cta", () => {
  assert.equal(paginaPadraoDoProduto("insta", "up1"), "upsell/up1");
  assert.equal(paginaPadraoDoProduto("insta", "basic"), "cta.html");
  assert.equal(paginaPadraoDoProduto("insta", "completo"), "cta.html");
  assert.equal(paginaPadraoDoProduto("molde", "front"), "index.html");
  assert.equal(paginaPadraoDoProduto("credits", "cu1"), "upsell/up1");
  assert.equal(paginaPadraoDoProduto("credits", "cu7"), "upsell/up7");
});
