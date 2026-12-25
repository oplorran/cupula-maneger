import { test } from "node:test";
import assert from "node:assert/strict";
import { anexarParamsCheckout } from "../lib/jornada-url.ts";

test("leva UTM, fbclid e sck para o checkout sem apagar o código do afiliado", () => {
  const url = anexarParamsCheckout("https://go.perfectpay.com.br/checkout?ref=PPA123&src=PPA123", {
    utm_source: "fb",
    utm_campaign: "inverno",
    fbclid: "abc",
    ttclid: "tt1",
    sck: "visitante-1",
    aff: "AFF-0001",
    funil: "insta",
    slot: "front",
  });
  const u = new URL(url);
  assert.equal(u.searchParams.get("ref"), "PPA123");
  assert.equal(u.searchParams.get("src"), "PPA123");
  assert.equal(u.searchParams.get("utm_source"), "fb");
  assert.equal(u.searchParams.get("utm_campaign"), "inverno");
  assert.equal(u.searchParams.get("fbclid"), "abc");
  assert.equal(u.searchParams.get("ttclid"), "tt1");
  assert.equal(u.searchParams.get("sck"), "visitante-1");
  assert.equal(u.searchParams.get("funil"), null);
  assert.equal(u.searchParams.get("slot"), null);
});

test("não sobrescreve parâmetro que o checkout já traz", () => {
  const url = anexarParamsCheckout("https://pay.paggins.com/x?aff=JA&utm_source=original", {
    aff: "NOVO",
    utm_source: "fb",
    visitor_id: "v2",
  });
  const u = new URL(url);
  assert.equal(u.searchParams.get("aff"), "JA");
  assert.equal(u.searchParams.get("utm_source"), "original");
  assert.equal(u.searchParams.get("sck"), "v2");
});

test("mantém o pipe da UTMify cru na URL de pagamento", () => {
  const url = anexarParamsCheckout("https://go.perfectpay.com.br/checkout?ref=PPA123", {
    utm_campaign: "cr10-insta-en-1712_|120254001354210717",
  });
  assert.equal(url.includes("%7C"), false);
  assert.equal(url.includes("utm_campaign=cr10-insta-en-1712_|120254001354210717"), true);
});

