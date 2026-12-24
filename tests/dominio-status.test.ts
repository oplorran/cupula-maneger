import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { dominioAtivoNaCupula } from "../lib/dominio-status-regra.ts";

describe("dominioAtivoNaCupula", () => {
  it("aceita somente active ou ativo", () => {
    assert.equal(dominioAtivoNaCupula("active"), true);
    assert.equal(dominioAtivoNaCupula("ATIVO"), true);
    assert.equal(dominioAtivoNaCupula("pending"), false);
    assert.equal(dominioAtivoNaCupula("ok"), false);
    assert.equal(dominioAtivoNaCupula(""), false);
  });
});
