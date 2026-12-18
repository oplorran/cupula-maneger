import { test } from "node:test";
import assert from "node:assert/strict";
import { hashSenha, conferirSenha } from "../lib/senha.ts";

/** Hash e conferência de senha. Erro aqui é login quebrado ou senha vazando. */

test("hash não guarda a senha em claro e usa salt próprio", () => {
  const h = hashSenha("senha-boa-123");
  assert.match(h, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
  assert.equal(h.includes("senha-boa-123"), false);
});

test("mesma senha gera hashes diferentes (salt por senha)", () => {
  assert.notEqual(hashSenha("igual"), hashSenha("igual"));
});

test("confere a senha certa e rejeita a errada", () => {
  const h = hashSenha("correta-123");
  assert.equal(conferirSenha("correta-123", h), true);
  assert.equal(conferirSenha("correta-124", h), false);
  assert.equal(conferirSenha("", h), false);
});

test("hash corrompido ou vazio não derruba a conferência", () => {
  assert.equal(conferirSenha("x", ""), false);
  assert.equal(conferirSenha("x", "scrypt$so_salt"), false);
  assert.equal(conferirSenha("x", "md5$aa$bb"), false);
  assert.equal(conferirSenha("x", "scrypt$aa$zzzz"), false);
});

test("prefixo vazio não passa", () => {
  // `scryptSync(senha, salt, 0)` devolve buffer vazio e "casa" com hash vazio.
  assert.equal(conferirSenha("qualquer", `scrypt$salt$`), false);
});
