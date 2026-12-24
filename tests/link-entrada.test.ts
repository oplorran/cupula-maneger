import { test } from "node:test";
import assert from "node:assert/strict";
import { linkDeEntrada } from "../lib/link-produto.ts";

test("entrada padrão continua na raiz do idioma", () => {
  assert.equal(
    linkDeEntrada("https://funil.exemplo", "en", "AFF-0007"),
    "https://funil.exemplo/en/?aff=AFF-0007",
  );
});

test("cash club abre a VSL da PV11", () => {
  assert.equal(
    linkDeEntrada("https://cashlot.pro", "en", "GABRIE9726", "cashclub"),
    "https://cashlot.pro/en/cta.html?aff=GABRIE9726",
  );
});
