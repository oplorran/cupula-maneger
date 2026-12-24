import { test } from "node:test";
import assert from "node:assert/strict";
import {
  emailValido,
  motivoDesativar,
  nomeValido,
  normalizarEmail,
  senhaNovaValida,
} from "../lib/usuarios-admin-regras.ts";

test("e-mail é aparado e vai para minúsculas", () => {
  assert.equal(normalizarEmail("  Admin@Cupula.Local "), "admin@cupula.local");
});

test("e-mail precisa de arroba e domínio", () => {
  assert.equal(emailValido("admin@cupula.local"), true);
  assert.equal(emailValido("sem-arroba"), false);
  assert.equal(emailValido("a@b"), false);
  assert.equal(emailValido(""), false);
});

test("nome vazio é recusado", () => {
  assert.equal(nomeValido("  "), null);
  assert.equal(nomeValido(" Maria "), "Maria");
});

test("senha nova exige 8 a 200 caracteres", () => {
  assert.equal(senhaNovaValida("1234567"), false);
  assert.equal(senhaNovaValida("12345678"), true);
  assert.equal(senhaNovaValida("x".repeat(201)), false);
});

test("não desativa a própria conta nem o último admin ativo", () => {
  assert.equal(
    motivoDesativar({ alvoId: 1, operadorId: 1, alvoAtivo: true, adminsAtivos: 2 }),
    "propria_conta",
  );
  assert.equal(
    motivoDesativar({ alvoId: 2, operadorId: 1, alvoAtivo: true, adminsAtivos: 1 }),
    "ultimo_admin",
  );
  assert.equal(
    motivoDesativar({ alvoId: 2, operadorId: 1, alvoAtivo: true, adminsAtivos: 2 }),
    null,
  );
  assert.equal(
    motivoDesativar({ alvoId: 2, operadorId: 1, alvoAtivo: false, adminsAtivos: 1 }),
    null,
  );
});
