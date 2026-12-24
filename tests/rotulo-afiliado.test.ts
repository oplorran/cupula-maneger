import { test } from "node:test";
import assert from "node:assert/strict";
import { classificarOrigem, codigoAtribuido, rotuloAfiliado } from "../lib/rotulo-afiliado.ts";

test("ranking prefere nome e cai no e-mail", () => {
  assert.equal(rotuloAfiliado("Gabriel Gustavo", "g@exemplo.com"), "Gabriel Gustavo");
  assert.equal(rotuloAfiliado("  ", "g@exemplo.com"), "g@exemplo.com");
  assert.equal(rotuloAfiliado(null, null), null);
});

test("comissão atribuída exige código", () => {
  assert.equal(codigoAtribuido("PPA123"), true);
  assert.equal(codigoAtribuido("  "), false);
  assert.equal(codigoAtribuido(null), false);
});

test("origem agrupa Facebook, vazio e o resto", () => {
  assert.equal(classificarOrigem("FB"), "facebook");
  assert.equal(classificarOrigem("instagram"), "facebook");
  assert.equal(classificarOrigem(""), "sem_origem");
  assert.equal(classificarOrigem(null), "sem_origem");
  assert.equal(classificarOrigem("google"), "outras");
});
