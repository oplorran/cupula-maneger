import { test } from "node:test";
import assert from "node:assert/strict";
import { conferirLimite, limparLimite, registrarFalha, ipDaRequisicao } from "../lib/login-limite.ts";

/** Freio de tentativas: sem ele o login é força bruta de senha. */

function req(cabecalhos: Record<string, string> = {}) {
  return new Request("http://x/api", { headers: cabecalhos });
}

test("começa liberado com 5 tentativas", () => {
  const e = conferirLimite("a@b.com", "1.1.1.1");
  assert.equal(e.bloqueado, false);
  assert.equal(e.restantes, 5);
});

test("bloqueia na sexta tentativa", () => {
  const email = "bloqueia@b.com";
  for (let i = 0; i < 5; i += 1) {
    assert.equal(conferirLimite(email, "2.2.2.2").bloqueado, false);
    registrarFalha(email, "2.2.2.2");
  }
  const e = conferirLimite(email, "2.2.2.2");
  assert.equal(e.bloqueado, true);
  assert.equal(e.restantes, 0);
  assert.ok(e.esperarSegundos > 0);
});

test("bloqueio é por e-mail + IP: outro IP continua livre", () => {
  const email = "por-ip@b.com";
  for (let i = 0; i < 5; i += 1) registrarFalha(email, "3.3.3.3");
  assert.equal(conferirLimite(email, "3.3.3.3").bloqueado, true);
  assert.equal(conferirLimite(email, "4.4.4.4").bloqueado, false);
});

test("sucesso limpa o contador", () => {
  const email = "limpa@b.com";
  for (let i = 0; i < 5; i += 1) registrarFalha(email, "5.5.5.5");
  limparLimite(email, "5.5.5.5");
  assert.equal(conferirLimite(email, "5.5.5.5").bloqueado, false);
});

test("e-mail é case-insensitive", () => {
  const email = "Maiusculo@B.com";
  for (let i = 0; i < 5; i += 1) registrarFalha(email, "6.6.6.6");
  assert.equal(conferirLimite("maiusculo@b.com", "6.6.6.6").bloqueado, true);
});

test("IP sai do x-forwarded-for (primeiro da lista) com fallback", () => {
  assert.equal(ipDaRequisicao(req({ "x-forwarded-for": "9.9.9.9, 10.0.0.1" })), "9.9.9.9");
  assert.equal(ipDaRequisicao(req({ "cf-connecting-ip": "8.8.8.8" })), "8.8.8.8");
  assert.equal(ipDaRequisicao(req()), "local");
});
