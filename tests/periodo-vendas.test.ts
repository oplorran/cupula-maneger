import { test } from "node:test";
import assert from "node:assert/strict";
import {
  detectarPreset,
  diasEntre,
  lerPeriodoPagina,
  periodoAnterior,
  periodoDoPreset,
  periodoPadrao,
} from "../lib/periodo-vendas.ts";

const agora = new Date("2026-12-23T15:00:00.000Z");

test("padrão são os últimos 30 dias civis em São Paulo", () => {
  const p = periodoPadrao(agora);
  assert.equal(p.de, "2026-11-24");
  assert.equal(p.ate, "2026-12-23");
  assert.equal(p.dias, 30);
  assert.equal(p.preset, "30");
});

test("presets fecham em hoje civil", () => {
  assert.deepEqual(
    { de: periodoDoPreset("hoje", agora).de, ate: periodoDoPreset("hoje", agora).ate },
    { de: "2026-12-23", ate: "2026-12-23" },
  );
  assert.equal(periodoDoPreset("7", agora).de, "2026-12-17");
  assert.equal(periodoDoPreset("mes", agora).de, "2026-12-01");
});

test("período anterior tem a mesma duração", () => {
  const anterior = periodoAnterior("2026-12-01", "2026-12-15");
  assert.equal(diasEntre("2026-12-01", "2026-12-15"), 15);
  assert.deepEqual(anterior, { de: "2026-11-16", ate: "2026-11-30" });
});

test("leitura da URL recusa intervalo invertido e data futura", () => {
  const invertido = lerPeriodoPagina({ de: "2026-12-20", ate: "2026-12-10" }, agora);
  assert.equal(invertido.erro, "intervalo_invalido");
  assert.equal(invertido.periodo.preset, "30");

  const futuro = lerPeriodoPagina({ de: "2026-12-23", ate: "2026-12-24" }, agora);
  assert.equal(futuro.erro, "data_futura");
});

test("depois da meia-noite UTC o padrão ainda usa o dia de São Paulo", () => {
  const madrugada = new Date("2026-12-24T02:30:00.000Z");
  const p = periodoPadrao(madrugada);
  assert.equal(p.ate, "2026-12-23");
  assert.equal(detectarPreset(p.de, p.ate, madrugada), "30");
});
