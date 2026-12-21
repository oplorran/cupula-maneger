import { test } from "node:test";
import assert from "node:assert/strict";
import { montarUrlRobo, urlPadraoDoRobo, urlPermitidaDoRobo } from "../lib/robo-url.ts";

test("URL padrão do robô usa o idioma e não leva query", () => {
  assert.equal(urlPadraoDoRobo("http://localhost:3100", "en"), "http://localhost:3100/en/");
  assert.equal(urlPadraoDoRobo("https://insta.exemplo/", "pt"), "https://insta.exemplo/pt/");
});

test("URL pedida conserva caminho e parâmetros", () => {
  const url = new URL(
    montarUrlRobo({
      baseUrl: "https://insta.exemplo",
      idioma: "en",
      sessao: "sessao1",
      pixelId: "123",
      alvo: "@perfil",
      urlPedida: "http://localhost:3100/en/cta.html?aff=ABC&utm_source=facebook",
    }),
  );
  assert.equal(url.origin, "http://localhost:3100");
  assert.equal(url.pathname, "/en/cta.html");
  assert.equal(url.searchParams.get("aff"), "ABC");
  assert.equal(url.searchParams.get("utm_source"), "facebook");
  assert.equal(url.searchParams.get("robo"), "sessao1");
  assert.equal(url.searchParams.get("px"), "123");
  assert.equal(url.searchParams.get("alvo"), "@perfil");
});

test("código do afiliado só entra se a URL ainda não tiver aff/ref", () => {
  const comAff = new URL(
    montarUrlRobo({
      baseUrl: "https://insta.exemplo",
      idioma: "en",
      sessao: "s",
      ref: "PAINEL",
      urlPedida: "https://insta.exemplo/en/?aff=ORIGINAL",
    }),
  );
  assert.equal(comAff.searchParams.get("aff"), "ORIGINAL");

  const semAff = new URL(
    montarUrlRobo({
      baseUrl: "https://insta.exemplo",
      idioma: "en",
      sessao: "s",
      ref: "PAINEL",
    }),
  );
  assert.equal(semAff.searchParams.get("aff"), "PAINEL");
});

test("robô só aceita URL do funil, domínio ligado ou local", () => {
  assert.equal(urlPermitidaDoRobo("http://localhost:3100/en/cta.html?aff=1", "https://insta.exemplo"), true);
  assert.equal(urlPermitidaDoRobo("https://insta.exemplo/en/?utm_source=fb", "https://insta.exemplo"), true);
  assert.equal(urlPermitidaDoRobo("https://afiliado.com/en/", "https://insta.exemplo", ["afiliado.com"]), true);
  assert.equal(urlPermitidaDoRobo("https://outro.com/en/", "https://insta.exemplo"), false);
  assert.equal(urlPermitidaDoRobo("javascript:alert(1)", "https://insta.exemplo"), false);
});
