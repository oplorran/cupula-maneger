import { test } from "node:test";
import assert from "node:assert/strict";
import { idiomaPadraoPainel, idiomasOrdenados, mesmoIdioma, rotuloIdioma } from "../lib/idioma-painel.ts";

test("inglês vem primeiro mesmo quando o funil lista outro idioma antes", () => {
  assert.deepEqual(idiomasOrdenados(["pt", "en", "es"]), ["en", "pt", "es"]);
  assert.equal(idiomaPadraoPainel(["pt", "en", "es"]), "en");
});

test("sem inglês, o padrão é o primeiro idioma publicado", () => {
  assert.equal(idiomaPadraoPainel(["es", "pt"]), "pt");
});

test("rótulo humano e comparação ignoram maiúsculas", () => {
  assert.equal(rotuloIdioma("EN"), "Inglês");
  assert.equal(mesmoIdioma("PT", "pt"), true);
  assert.equal(mesmoIdioma("en", "pt"), false);
});
