import { test } from "node:test";
import assert from "node:assert/strict";
import {
  indiceCorteRayBan,
  lerMesCorrida,
  nomePublicoCorrida,
  pecaCorridaDe,
  percentualMeta,
  primeiroABaterMeta,
  ritmoProjetado,
} from "../lib/corrida-calculo.ts";

test("nome público usa primeiro nome e inicial", () => {
  assert.equal(nomePublicoCorrida("Gustavo Silva"), "Gustavo S.");
  assert.equal(nomePublicoCorrida("Madonna"), "Madonna");
  assert.equal(nomePublicoCorrida("  "), "Afiliado");
  assert.equal(nomePublicoCorrida(null), "Afiliado");
});

test("mês corrente em São Paulo fica parcial até hoje", () => {
  const mes = lerMesCorrida(undefined, new Date("2026-12-23T15:00:00.000Z"));
  assert.equal(mes.chave, "2026-12");
  assert.equal(mes.de, "2026-12-01");
  assert.equal(mes.ate, "2026-12-23");
  assert.equal(mes.diaDoMes, 23);
  assert.equal(mes.diasNoMes, 31);
  assert.equal(mes.parcial, true);
});

test("depois da meia-noite UTC o mês ainda é o de São Paulo", () => {
  const mes = lerMesCorrida(undefined, new Date("2026-12-01T02:30:00.000Z"));
  assert.equal(mes.chave, "2026-11");
  assert.equal(mes.ate, "2026-11-30");
  assert.equal(mes.parcial, true);
  const fechado = lerMesCorrida("2026-11", new Date("2026-12-01T15:00:00.000Z"));
  assert.equal(fechado.parcial, false);
  assert.equal(fechado.ate, "2026-11-30");
});

test("mês passado fecha no último dia", () => {
  const mes = lerMesCorrida("2026-07", new Date("2026-12-23T15:00:00.000Z"));
  assert.equal(mes.de, "2026-07-01");
  assert.equal(mes.ate, "2026-07-31");
  assert.equal(mes.parcial, false);
  assert.equal(mes.diaDoMes, 31);
});

test("mês futuro cai no mês corrente", () => {
  const mes = lerMesCorrida("2027-01", new Date("2026-12-23T15:00:00.000Z"));
  assert.equal(mes.chave, "2026-12");
});

test("ritmo projeta o mês e não divide por zero", () => {
  assert.equal(ritmoProjetado(2300, 23, 31), (2300 / 23) * 31);
  assert.equal(ritmoProjetado(1000, 0, 31), 0);
  assert.equal(percentualMeta(50_000), 50);
  assert.equal(percentualMeta(200_000), 100);
});

test("primeiro a bater 100 mil segue a ordem das vendas", () => {
  const id = primeiroABaterMeta([
    { afiliadoId: 2, comissao: 40_000 },
    { afiliadoId: 1, comissao: 60_000 },
    { afiliadoId: 2, comissao: 70_000 },
    { afiliadoId: 1, comissao: 50_000 },
  ]);
  assert.equal(id, 2);
});

test("corte do Ray-Ban fica depois da última pessoa acima da meta", () => {
  assert.equal(indiceCorteRayBan([120_000, 80_000, 50_000, 10_000]), 2);
  assert.equal(indiceCorteRayBan([10_000, 0]), -1);
  assert.equal(indiceCorteRayBan([80_000, 60_000]), -1);
});

test("peça do post leva só o nome público", () => {
  const peca = pecaCorridaDe({
    mes: lerMesCorrida("2026-12", new Date("2026-12-23T15:00:00.000Z")),
    linhas: [
      {
        afiliadoId: 1,
        nome: "Gustavo Silva",
        email: "gustavo@exemplo.com",
        nomePublico: "Gustavo S.",
        ativo: true,
        vendas: 2,
        comissao: 100,
        ritmo: 130,
        posicao: 1,
        acimaRayBan: false,
      },
    ],
    lider: {
      afiliadoId: 1,
      nome: "Gustavo Silva",
      email: "gustavo@exemplo.com",
      nomePublico: "Gustavo S.",
      ativo: true,
      vendas: 2,
      comissao: 100,
      ritmo: 130,
      posicao: 1,
      acimaRayBan: false,
    },
    totalComissao: 100,
    naDisputa: 1,
    corteRayBan: -1,
    primeiroMacbookId: null,
    metaRayBan: 50_000,
    metaMacbook: 100_000,
  });
  assert.equal(peca.linhas[0].nomePublico, "Gustavo S.");
  assert.equal("email" in peca.linhas[0], false);
  assert.equal("nome" in peca.linhas[0], false);
});
