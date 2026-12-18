import { test } from "node:test";
import assert from "node:assert/strict";
import { idValido } from "../lib/id.ts";

/**
 * Id inválido devolvia 200: `Number(x) || 0` virava `id = 0`, não achava
 * ninguém e a API respondia sucesso. Estes testes travam o 400.
 */

test("aceita inteiro positivo", () => {
  assert.equal(idValido(11), 11);
  assert.equal(idValido("11"), 11);
  assert.equal(idValido(1), 1);
});

test("aceita string com espaço em volta", () => {
  assert.equal(idValido("  7  "), 7);
});

test("recusa ausente, vazio e nulo", () => {
  assert.equal(idValido(undefined), null);
  assert.equal(idValido(null), null);
  assert.equal(idValido(""), null);
  assert.equal(idValido("   "), null);
});

test("recusa zero e negativo", () => {
  assert.equal(idValido(0), null);
  assert.equal(idValido("0"), null);
  assert.equal(idValido(-3), null);
  assert.equal(idValido("-3"), null);
});

test("recusa texto e lixo no meio", () => {
  assert.equal(idValido("abc"), null);
  assert.equal(idValido("12abc"), null);
  assert.equal(idValido("abc12"), null);
});

test("recusa notação científica e decimal", () => {
  // `Number("1e3")` é 1000, mas um id "1e3" na URL não é o que se espera
  assert.equal(idValido("1e3"), null);
  assert.equal(idValido("1.5"), null);
  assert.equal(idValido(1.5), null);
});

test("recusa NaN e Infinity", () => {
  assert.equal(idValido(NaN), null);
  assert.equal(idValido(Infinity), null);
});

test("recusa booleano", () => {
  assert.equal(idValido(true), null);
});
