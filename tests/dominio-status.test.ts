import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  dominioAtivoNaCupula,
  dominioLigadoAoSite,
  podeReligarDominio,
  statusDominioPublicado,
} from "../lib/dominio-status-regra.ts";

describe("dominioAtivoNaCupula", () => {
  it("aceita somente active ou ativo", () => {
    assert.equal(dominioAtivoNaCupula("active"), true);
    assert.equal(dominioAtivoNaCupula("ATIVO"), true);
    assert.equal(dominioAtivoNaCupula("pending"), false);
    assert.equal(dominioAtivoNaCupula("inactive"), false);
    assert.equal(dominioAtivoNaCupula("ok"), false);
    assert.equal(dominioAtivoNaCupula(""), false);
  });
});

describe("vinculo do dominio no site molde", () => {
  it("só considera ligado quando o site da Cúpula é o site_cupula do funil", () => {
    assert.equal(dominioLigadoAoSite("insta-funnel-molde", "insta-funnel-molde"), true);
    assert.equal(dominioLigadoAoSite("whatsapp", "whatsapp"), true);
    assert.equal(dominioLigadoAoSite("", "whatsapp"), false);
    assert.equal(dominioLigadoAoSite("insta", "insta-funnel-molde"), false);
    assert.equal(dominioLigadoAoSite("cashclub", "cashclub-funnel"), false);
  });

  it("religa domínio solto e recusa host de outro funil", () => {
    assert.equal(podeReligarDominio("", "vireon-funnel"), true);
    assert.equal(podeReligarDominio("lovetrack-funnel", "lovetrack-funnel"), true);
    assert.equal(podeReligarDominio("whatsapp", "insta-funnel-molde"), false);
    assert.equal(podeReligarDominio("cashclub-funnel", ""), false);
  });

  it("ativo exige DNS e vínculo no molde", () => {
    assert.equal(statusDominioPublicado(true, true), "ativo");
    assert.equal(statusDominioPublicado(true, false), "pendente");
    assert.equal(statusDominioPublicado(false, true), "pendente");
  });
});
