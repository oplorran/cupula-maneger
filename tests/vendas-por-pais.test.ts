import { test } from "node:test";
import assert from "node:assert/strict";
import { centroidePais, isoPais, nomePais } from "../lib/paises-iso.ts";
import {
  diaCivilNoFuso,
  limitesJanelaCivil,
  meiaNoiteNoFuso,
  montarAnalise,
  variacaoPeriodo,
} from "../lib/analise-pais.ts";

test("ISO aceita código de duas letras e recusa o resto", () => {
  assert.equal(isoPais("us"), "US");
  assert.equal(isoPais(" BR "), "BR");
  assert.equal(isoPais("Brasil"), null);
  assert.equal(isoPais(""), null);
  assert.equal(isoPais(null), null);
});

test("nome do país sai em português", () => {
  assert.equal(nomePais("US"), "Estados Unidos");
  assert.equal(nomePais("AU"), "Austrália");
  assert.equal(nomePais("GB"), "Reino Unido");
});

test("ranking usa os quatro primeiros, Outros e Sem país", () => {
  const analise = montarAnalise(
    [
      { pais: "US", vendas: 10, valor: 100 },
      { pais: "AU", vendas: 4, valor: 40 },
      { pais: "GB", vendas: 3, valor: 30 },
      { pais: "CA", vendas: 2, valor: 20 },
      { pais: "IN", vendas: 1, valor: 10 },
      { pais: null, vendas: 2, valor: 20 },
      { pais: "Brasil", vendas: 1, valor: 5 },
    ],
    100,
  );

  assert.equal(analise.totalVendas, 23);
  assert.equal(analise.totalValor, 225);
  assert.deepEqual(
    analise.fatias.map((f) => f.chave),
    ["US", "AU", "GB", "CA", "OUTROS", "SEM_PAIS"],
  );
  assert.equal(analise.fatias.find((f) => f.chave === "SEM_PAIS")?.vendas, 3);
  assert.equal(analise.marcadores.length, 5);
  assert.equal(analise.vazio, false);
  const soma = analise.fatias.reduce((s, f) => s + f.participacao, 0);
  assert.ok(Math.abs(soma - 100) < 0.001);
});

test("janela sem venda fica vazia e sem variação inventada", () => {
  const analise = montarAnalise([], 0);
  assert.equal(analise.vazio, true);
  assert.equal(analise.variacao, null);
  assert.equal(variacaoPeriodo(50, 0), null);
  assert.equal(variacaoPeriodo(150, 100), 50);
});

test("país com ISO válido tem centróide no globo", () => {
  for (const iso of ["CN", "RU", "PL", "FI", "VN", "UY", "GT", "US", "BR"]) {
    assert.ok(centroidePais(iso), iso);
  }
  assert.equal(centroidePais("SEM"), null);
});

test("janela de 30 dias usa o dia civil de São Paulo", () => {
  const agora = new Date("2026-12-23T15:00:00.000Z");
  assert.equal(diaCivilNoFuso(agora), "2026-12-23");
  assert.equal(meiaNoiteNoFuso("2026-12-23").toISOString(), "2026-12-23T03:00:00.000Z");

  const atual = limitesJanelaCivil(agora, 30, 0);
  assert.equal(atual.inicio.toISOString(), "2026-11-24T03:00:00.000Z");
  assert.equal(atual.fim.toISOString(), agora.toISOString());

  const anterior = limitesJanelaCivil(agora, 60, 30);
  assert.equal(anterior.inicio.toISOString(), "2026-10-25T03:00:00.000Z");
  assert.equal(anterior.fim.toISOString(), "2026-11-24T03:00:00.000Z");
});

test("depois da meia-noite UTC ainda é o dia anterior em São Paulo", () => {
  const agora = new Date("2026-12-24T02:30:00.000Z");
  assert.equal(diaCivilNoFuso(agora), "2026-12-23");
  const atual = limitesJanelaCivil(agora, 30, 0);
  assert.equal(atual.inicio.toISOString(), "2026-11-24T03:00:00.000Z");
});
