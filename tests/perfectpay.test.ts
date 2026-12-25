import { test } from "node:test";
import assert from "node:assert/strict";
import { lerPedidoPerfect } from "../lib/perfectpay.ts";

/**
 * Leitura do payload da Perfect Pay.
 *
 * O formato documentado usa `sale_status_enum` numérico, mas o webhook real
 * também manda o rótulo textual ("approved") e o identificador do afiliado
 * como `metadata._fbc` / `metadata.ref`, com underscore. Ler só o formato
 * documentado deixava a venda como `unknown` (sem Purchase) e o Purchase sem
 * fbc, que é o parâmetro de atribuição da Meta.
 */

const base = (extra: Record<string, unknown> = {}) => ({
  code: "PP-TESTE-1",
  sale_status_enum: "2",
  sale_amount: 97.5,
  customer: { email: "p@teste.local" },
  product: { name: "Produto" },
  metadata: {},
  ...extra,
});

test("status numérico continua mapeado", () => {
  assert.equal(lerPedidoPerfect(base()).status, "approved");
  assert.equal(lerPedidoPerfect(base({ sale_status_enum: "7" })).status, "refunded");
});

test("status textual é reconhecido, inclusive em caixa alta", () => {
  assert.equal(lerPedidoPerfect(base({ sale_status_enum: "approved" })).status, "approved");
  assert.equal(lerPedidoPerfect(base({ sale_status_enum: "APPROVED" })).status, "approved");
  assert.equal(lerPedidoPerfect(base({ sale_status_enum: "charged_back" })).status, "chargeback");
});

test("rejected vira cancelled para caber no vocabulário gravado", () => {
  // 'rejected' cru não casaria os comparadores literais do painel e da receita.
  assert.equal(lerPedidoPerfect(base({ sale_status_enum: "rejected" })).status, "cancelled");
});

test("status fora do mapa não perde a venda: vira unknown", () => {
  assert.equal(lerPedidoPerfect(base({ sale_status_enum: "99" })).status, "unknown");
  assert.equal(lerPedidoPerfect(base({ sale_status_enum: "foobar" })).status, "unknown");
  assert.equal(lerPedidoPerfect(base({ sale_status_enum: undefined })).status, "unknown");
});

test("sale_status_detail ainda refina o status", () => {
  assert.equal(lerPedidoPerfect(base({ sale_status_detail: "refunded by customer" })).status, "refunded");
  assert.equal(lerPedidoPerfect(base({ sale_status_detail: "chargeback" })).status, "chargeback");
});

test("_fbc tem precedência sobre fbc e sobre fbclid cru", () => {
  const p = lerPedidoPerfect(base({ metadata: { _fbc: "fb.1.1.AAAbbbCCC1", fbc: "fb.1.2.BBBbbbCCC2", fbclid: "CCC" } }));
  assert.equal(p.fbc, "fb.1.1.AAAbbbCCC1");
});

test("fbclid cru é normalizado, nunca gravado como veio", () => {
  // O banco e a Meta esperam fb.<sub>.<ts>.<clid> (RN016).
  const p = lerPedidoPerfect(base({ metadata: { fbclid: "IwARxyz12345" } }));
  assert.match(String(p.fbc), /^fb\.1\.\d+\.IwARxyz12345$/);
});

test("_fbp é lido e validado", () => {
  assert.equal(lerPedidoPerfect(base({ metadata: { _fbp: "fb.1.1700000000000.123" } })).fbp, "fb.1.1700000000000.123");
  assert.equal(lerPedidoPerfect(base({ metadata: { _fbp: "lixo" } })).fbp, null);
});

test("ref só é usado com prefixo PPA e vence o src", () => {
  assert.equal(lerPedidoPerfect(base({ metadata: { ref: "PPA269AJ" } })).codigo, "PPA269AJ");
  assert.equal(lerPedidoPerfect(base({ metadata: { ref: "facebook" } })).codigo, null);
  assert.equal(lerPedidoPerfect(base({ metadata: { ref: "PPA269AJ", src: "PPA999" } })).codigo, "PPA269AJ");
});

test("commission continua vencendo o ref", () => {
  const p = lerPedidoPerfect(
    base({ metadata: { ref: "PPA269AJ" }, commission: [{ affiliation_type_enum: "5", affiliation_code: "PPA111", commission_amount: 10 }] }),
  );
  assert.equal(p.codigo, "PPA111");
  assert.equal(p.comissao, 10);
});

test("a comissão do afiliado não vira produto de crédito", () => {
  assert.equal(lerPedidoPerfect(base({ product: { name: "Credits - 2700" } })).credito, true);
  assert.equal(lerPedidoPerfect(base({ product: { name: "Curso" } })).credito, false);
});

test("funil cai no utm_campaign quando não há host", () => {
  assert.equal(lerPedidoPerfect(base({ metadata: { utm_campaign: "insta" } })).funil, "insta");
  assert.equal(lerPedidoPerfect(base()).funil, "perfectpay");
});

test("pedido usa pedido no topo quando falta code (formato antigo de QA)", () => {
  assert.equal(lerPedidoPerfect({ pedido: "PP_1", sale_status_enum: "2", customer: { email: "a@b.co" } }).pedido, "PP_1");
});

test("moeda vem do payload quando a Perfect Pay informa", () => {
  assert.equal(lerPedidoPerfect(base({ currency_paid: "EGP" })).moeda, "EGP");
  assert.equal(lerPedidoPerfect(base({ currency_enum_key: "USD" })).moeda, "USD");
  assert.equal(lerPedidoPerfect(base({ currency_enum: 2 })).moeda, "USD");
  assert.equal(lerPedidoPerfect(base({ currency_enum: 1 })).moeda, "BRL");
});

test("sem campo de moeda o pedido continua em BRL", () => {
  assert.equal(lerPedidoPerfect(base()).moeda, "BRL");
});

test("currency_paid usa o valor pago, não o sale_amount da oferta", () => {
  const p = lerPedidoPerfect(base({ currency_paid: "EGP", sale_amount: 27, sale_amount_paid: 1350 }));
  assert.equal(p.moeda, "EGP");
  assert.equal(p.valor, 1350);
});
