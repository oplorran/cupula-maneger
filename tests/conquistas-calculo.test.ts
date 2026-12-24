import { test } from "node:test";
import assert from "node:assert/strict";
import {
  conquistaCumprida,
  emblemaValido,
  faltaConquista,
  mimeDoEmblema,
  ordenarProximos,
  percentualConquista,
  vendaContaNoFunil,
} from "../lib/conquistas-calculo.ts";
import {
  diaDaVenda,
  mesCivilConquista,
  semanaCivilConquista,
  vendaNoIntervalo,
} from "../lib/conquistas-periodo.ts";

test("cumprimento usa maior ou igual ao valor", () => {
  assert.equal(conquistaCumprida(4999.99, 5000), false);
  assert.equal(conquistaCumprida(5000, 5000), true);
  assert.equal(conquistaCumprida(5000.01, 5000), true);
  assert.equal(percentualConquista(2500, 5000), 50);
  assert.equal(faltaConquista(3200, 5000), 1800);
});

test("próximos ordenam pelo maior percentual", () => {
  const ordem = ordenarProximos([
    { nome: "Longe", percentual: 10, atual: 100 },
    { nome: "Perto", percentual: 80, atual: 800 },
    { nome: "Empate B", percentual: 80, atual: 400 },
    { nome: "Empate A", percentual: 80, atual: 400 },
  ]);
  assert.deepEqual(
    ordem.map((i) => i.nome),
    ["Perto", "Empate A", "Empate B", "Longe"],
  );
});

test("semana civil começa na segunda em São Paulo", () => {
  const semana = semanaCivilConquista(new Date("2026-12-23T15:00:00.000Z"));
  assert.equal(semana.de, "2026-12-21");
  assert.equal(semana.ate, "2026-12-27");
});

test("depois da meia-noite UTC a semana ainda é a de São Paulo", () => {
  const semana = semanaCivilConquista(new Date("2026-12-21T02:30:00.000Z"));
  assert.equal(semana.de, "2026-12-14");
  assert.equal(semana.ate, "2026-12-20");
});

test("mês civil fecha no último dia", () => {
  const mes = mesCivilConquista(new Date("2026-12-23T15:00:00.000Z"));
  assert.equal(mes.de, "2026-12-01");
  assert.equal(mes.ate, "2026-12-31");
  const fevereiro = mesCivilConquista(new Date("2026-02-10T15:00:00.000Z"));
  assert.equal(fevereiro.de, "2026-02-01");
  assert.equal(fevereiro.ate, "2026-02-28");
});

test("venda entra no dia civil de São Paulo", () => {
  assert.equal(diaDaVenda("2026-12-01T02:30:00.000Z"), "2026-11-30");
  assert.equal(vendaNoIntervalo("2026-12-21", "2026-12-21", "2026-12-27"), true);
  assert.equal(vendaNoIntervalo("2026-12-20", "2026-12-21", "2026-12-27"), false);
});

test("desafio usa o slug da venda e cai no funil do código quando o funil veio sujo", () => {
  const slugs = new Set(["cashclub", "insta"]);
  const cash = new Set(["PPA-CASH"]);
  const soCash = new Set(["cashclub"]);
  assert.equal(
    vendaContaNoFunil({
      funilVenda: "cashclub",
      codigo: "PPA-OUTRO",
      funilDesafio: "cashclub",
      slugsFunil: slugs,
      codigosDoFunil: cash,
      funisDoCodigo: new Set(["insta"]),
    }),
    true,
  );
  assert.equal(
    vendaContaNoFunil({
      funilVenda: "insta",
      codigo: "PPA-CASH",
      funilDesafio: "cashclub",
      slugsFunil: slugs,
      codigosDoFunil: cash,
      funisDoCodigo: soCash,
    }),
    false,
  );
  assert.equal(
    vendaContaNoFunil({
      funilVenda: "perfectpay",
      codigo: "PPA-CASH",
      funilDesafio: "cashclub",
      slugsFunil: slugs,
      codigosDoFunil: cash,
      funisDoCodigo: soCash,
    }),
    true,
  );
  assert.equal(
    vendaContaNoFunil({
      funilVenda: "perfectpay",
      codigo: "PPA-OUTRO",
      funilDesafio: "cashclub",
      slugsFunil: slugs,
      codigosDoFunil: cash,
      funisDoCodigo: soCash,
    }),
    false,
  );
  assert.equal(
    vendaContaNoFunil({
      funilVenda: "perfectpay",
      codigo: "PPA-CASH",
      funilDesafio: "cashclub",
      slugsFunil: slugs,
      codigosDoFunil: cash,
      funisDoCodigo: new Set(["cashclub", "insta"]),
    }),
    false,
  );
});

test("emblema aceita PNG JPEG e WebP pelos magic bytes", () => {
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]);
  const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  const svg = Uint8Array.from([0x3c, 0x73, 0x76, 0x67]);
  assert.equal(mimeDoEmblema(png), "image/png");
  assert.equal(mimeDoEmblema(jpeg), "image/jpeg");
  assert.equal(mimeDoEmblema(webp), "image/webp");
  assert.equal(mimeDoEmblema(svg), null);
  assert.equal(emblemaValido(png), "image/png");
  assert.equal(emblemaValido(new Uint8Array(256 * 1024 + 1)), null);
});
