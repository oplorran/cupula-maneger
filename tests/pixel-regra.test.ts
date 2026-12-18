import { test } from "node:test";
import assert from "node:assert/strict";
import { decidirFontePixel } from "../lib/pixel-regra.ts";

/**
 * Precedência de pixel. O afiliado prevalece, mas só no domínio dele.
 *
 * O defeito que estes testes travam: domínio de afiliado sem token devolvia
 * lista vazia e o evento sumia — nem afiliado, nem produtor recebiam.
 */

test("domínio com pixel próprio manda, mesmo havendo produtor", () => {
  assert.equal(
    decidirFontePixel({ temPixelDoDominio: true, dominioEhDeAfiliado: true, temPixelDoProdutor: true }),
    "dominio",
  );
  assert.equal(
    decidirFontePixel({ temPixelDoDominio: true, dominioEhDeAfiliado: false, temPixelDoProdutor: true }),
    "dominio",
  );
});

test("domínio de afiliado sem token cai no produtor em vez de sumir", () => {
  assert.equal(
    decidirFontePixel({ temPixelDoDominio: false, dominioEhDeAfiliado: true, temPixelDoProdutor: true }),
    "produtor",
  );
});

test("domínio de afiliado sem token e sem produtor não tem para quem ir", () => {
  assert.equal(
    decidirFontePixel({ temPixelDoDominio: false, dominioEhDeAfiliado: true, temPixelDoProdutor: false }),
    null,
  );
});

test("sem domínio cadastrado o tráfego é do produtor", () => {
  assert.equal(
    decidirFontePixel({ temPixelDoDominio: false, dominioEhDeAfiliado: false, temPixelDoProdutor: true }),
    "produtor",
  );
});

test("sem domínio e sem produtor não dispara", () => {
  assert.equal(
    decidirFontePixel({ temPixelDoDominio: false, dominioEhDeAfiliado: false, temPixelDoProdutor: false }),
    null,
  );
});
