import { test } from "node:test";
import assert from "node:assert/strict";
import { aplicarCodigo, aceitaCodigo, jaTemCodigo, parametrosDe, plataformaDoLink } from "../lib/plataforma.ts";

/**
 * Regras de plataforma do checkout.
 *
 * A PerfectPay usa `ref` + `src`; a Paggins usa `aff`. Código no parâmetro
 * errado não credita ninguém. O gateway também depende de `plataformaDoLink`
 * para recusar host desconhecido em vez de mandar tráfego sem atribuição.
 */

test("reconhece a plataforma pelo host, inclusive subdomínio e www", () => {
  assert.equal(plataformaDoLink("https://go.perfectpay.com.br/x"), "perfectpay");
  assert.equal(plataformaDoLink("https://www.centerpag.com/x"), "perfectpay");
  assert.equal(plataformaDoLink("https://pay.paggins.com/x"), "paggins");
  assert.equal(plataformaDoLink("https://api.paggins.com/x"), "paggins");
});

test("host parecido mas diferente não é confundido", () => {
  assert.equal(plataformaDoLink("https://perfectpay.com.br.evil.com/x"), "");
  assert.equal(plataformaDoLink("https://naopaggins.com/x"), "");
});

test("host desconhecido e URL inválida não aceitam código", () => {
  assert.equal(aceitaCodigo("https://loja.propria.com/checkout"), false);
  assert.equal(aceitaCodigo("texto"), false);
  assert.equal(aceitaCodigo("https://go.perfectpay.com.br/x"), true);
});

test("parâmetros por plataforma", () => {
  assert.deepEqual(parametrosDe("https://go.perfectpay.com.br/x"), ["ref", "src"]);
  assert.deepEqual(parametrosDe("https://pay.paggins.com/x"), ["aff"]);
  assert.deepEqual(parametrosDe("https://outro.com/x"), []);
});

test("detecta código já posto em qualquer parâmetro conhecido", () => {
  assert.equal(jaTemCodigo("https://go.perfectpay.com.br/x?ref=PPA1"), true);
  assert.equal(jaTemCodigo("https://pay.paggins.com/x?aff=ABC"), true);
  assert.equal(jaTemCodigo("https://go.perfectpay.com.br/x?utm=1"), false);
});

test("PerfectPay recebe o código em ref e src", () => {
  const u = aplicarCodigo("https://go.perfectpay.com.br/x", "PPA123");
  assert.equal(u, "https://go.perfectpay.com.br/x?ref=PPA123&src=PPA123");
});

test("Paggins recebe o código em aff, sem sobrescrever o que já existe", () => {
  assert.equal(aplicarCodigo("https://pay.paggins.com/x", "ABC1"), "https://pay.paggins.com/x?aff=ABC1");
  assert.equal(aplicarCodigo("https://pay.paggins.com/x?aff=JA", "ABC1"), "https://pay.paggins.com/x?aff=JA");
});

test("upsell troca o ref mas preserva src que já é código", () => {
  const u = aplicarCodigo("https://go.perfectpay.com.br/x?ref=PPAANTIGO&src=PPAANTIGO", "PPANOVO", true);
  assert.equal(u, "https://go.perfectpay.com.br/x?ref=PPANOVO&src=PPAANTIGO");
});

test("entrada não troca código já posto por outro que já é código", () => {
  const u = aplicarCodigo("https://go.perfectpay.com.br/x?ref=PPAANTIGO&src=PPAANTIGO", "PPANOVO", false);
  assert.equal(u, "https://go.perfectpay.com.br/x?ref=PPAANTIGO&src=PPAANTIGO");
});

test("código vazio e host desconhecido devolvem a URL original", () => {
  assert.equal(aplicarCodigo("https://go.perfectpay.com.br/x", ""), "https://go.perfectpay.com.br/x");
  assert.equal(aplicarCodigo("https://outro.com/x", "PPA1"), "https://outro.com/x");
});

test("URL inválida não derruba a função", () => {
  assert.equal(aplicarCodigo("nao-e-url", "PPA1"), "nao-e-url");
});
