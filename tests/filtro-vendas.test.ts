import { test } from "node:test";
import assert from "node:assert/strict";
import {
  chaveProduto,
  clausulaVendas,
  dataIsoValida,
  opcoesDeProduto,
} from "../lib/filtro-vendas.ts";

test("aceita data civil válida e recusa dia inexistente", () => {
  assert.equal(dataIsoValida("2026-12-23"), true);
  assert.equal(dataIsoValida("2026-02-29"), false);
  assert.equal(dataIsoValida("23/12/2026"), false);
  assert.equal(dataIsoValida(""), false);
});

test("produto com código Perfect Pay vence o nome", () => {
  assert.equal(chaveProduto("PPPBFSK2", "Front"), "c:PPPBFSK2");
  assert.equal(chaveProduto("", "Front"), "n:Front");
  assert.equal(chaveProduto(null, null), "n:");
});

test("opções agrupam pelo código e caem no nome quando falta código", () => {
  const opcoes = opcoesDeProduto([
    { product_code: "AAA", produto: "Front A" },
    { product_code: "AAA", produto: "Front A promo" },
    { product_code: null, produto: "Avulso" },
    { product_code: "", produto: "" },
  ]);
  assert.deepEqual(
    opcoes.map((o) => o.valor).sort(),
    ["c:AAA", "n:Avulso"],
  );
  assert.equal(opcoes.find((o) => o.valor === "c:AAA")?.rotulo, "Front A");
});

test("rótulo repetido ganha o código ou o aviso de venda sem código", () => {
  const opcoes = opcoesDeProduto([
    { product_code: "AAA", produto: "Front" },
    { product_code: null, produto: "Front" },
  ]);
  assert.equal(opcoes.find((o) => o.valor === "c:AAA")?.rotulo, "Front · AAA");
  assert.equal(opcoes.find((o) => o.valor === "n:Front")?.rotulo, "Front (sem código)");
});

test("intervalo invertido e produto sem prefixo são recusados", () => {
  assert.equal(clausulaVendas({ de: "2026-12-24", ate: "2026-12-23" }).erro, "intervalo_invalido");
  assert.equal(clausulaVendas({ produto: "Front" }).erro, "produto_invalido");
  assert.equal(clausulaVendas({ de: "2026-13-01" }).erro, "data_invalida");
});

test("afiliado sem código não vê venda nenhuma", () => {
  const r = clausulaVendas({ codigos: [] });
  assert.ok(r.where.includes("FALSE"));
});
