import { test } from "node:test";
import assert from "node:assert/strict";
import { classificarResultadoCapi, pixelEhQa } from "../lib/resultado-capi.ts";

test("Meta recebeu continua aceito", () => {
  assert.equal(
    classificarResultadoCapi({
      fb_success: true,
      afiliado_id: 5,
      tinha_pixel: true,
      tem_funil: true,
      tem_checkout: true,
    }),
    "aceito",
  );
});

test("falha só com afiliado, pixel, funil e checkout", () => {
  assert.equal(
    classificarResultadoCapi({
      fb_success: false,
      afiliado_id: 5,
      tinha_pixel: true,
      tem_funil: true,
      tem_checkout: true,
    }),
    "falha",
  );
});

test("venda direta sem pixel não é falha", () => {
  assert.equal(
    classificarResultadoCapi({
      fb_success: false,
      pixel_id: null,
      afiliado_id: null,
      tinha_pixel: false,
      tem_funil: false,
      tem_checkout: true,
    }),
    "direto",
  );
});

test("afiliado sem pixel na hora não é falha", () => {
  assert.equal(
    classificarResultadoCapi({
      fb_success: false,
      pixel_id: "1234567890123456",
      pixel_name: "QA",
      afiliado_id: 5,
      tinha_pixel: false,
      tem_funil: true,
      tem_checkout: true,
    }),
    "afiliado_sem_pixel",
  );
});

test("pixel QA do produtor fica em QA", () => {
  assert.equal(pixelEhQa("1234567890123456", "QA"), true);
  assert.equal(
    classificarResultadoCapi({
      fb_success: false,
      pixel_id: "1234567890123456",
      pixel_name: "QA",
      afiliado_id: null,
      tinha_pixel: false,
      tem_funil: true,
      tem_checkout: true,
    }),
    "pixel_qa",
  );
});

test("afiliado com pixel mas sem checkout não é falha", () => {
  assert.equal(
    classificarResultadoCapi({
      fb_success: false,
      afiliado_id: 5,
      tinha_pixel: true,
      tem_funil: true,
      tem_checkout: false,
    }),
    "sem_dados",
  );
});
