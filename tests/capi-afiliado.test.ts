import { test } from "node:test";
import assert from "node:assert/strict";
import { affDaUrl, affDoEvento, slotDoEvento } from "../lib/capi-afiliado.ts";

test("lê aff da URL do evento quando o corpo vem vazio", () => {
  assert.equal(
    affDoEvento("", "https://exemplo.site/en/light/phone.html?aff=AFF-0028&utm_source=FB"),
    "AFF-0028",
  );
  assert.equal(affDaUrl("https://exemplo.site/en/?ref=AFF-0028"), "AFF-0028");
});

test("o aff do corpo prevalece sobre a URL", () => {
  assert.equal(
    affDoEvento("AFF-0005", "https://exemplo.site/en/?aff=AFF-0028"),
    "AFF-0005",
  );
});

test("content_name de página não vira slot; a página define light ou front", () => {
  assert.equal(slotDoEvento("", "light/phone.html"), "light");
  assert.equal(slotDoEvento("", "cta.html"), "front");
  assert.equal(slotDoEvento("light", "light/phone.html"), "light");
  assert.equal(slotDoEvento("", "upsell/up2"), "up2");
});
