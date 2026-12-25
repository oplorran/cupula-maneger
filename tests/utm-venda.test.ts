import { test } from "node:test";
import assert from "node:assert/strict";
import {
  escolherUtmUnica,
  mesclarUtmNoPayload,
  payloadTemUtm,
  utmDeEvento,
  utmDoPayload,
} from "../lib/utm-venda.ts";

test("lê UTM do metadata da Perfect Pay", () => {
  const utm = utmDoPayload({
    metadata: { utm_source: "FB", utm_campaign: "inverno", utm_content: "video-a" },
  });
  assert.equal(utm.utm_source, "FB");
  assert.equal(utm.utm_campaign, "inverno");
  assert.equal(utm.utm_origem, "webhook");
  assert.equal(payloadTemUtm({ metadata: { utm_source: "FB" } }), true);
  assert.equal(payloadTemUtm({ metadata: { src: "PPA123" } }), false);
});

test("lê UTM da jornada no evento", () => {
  const utm = utmDeEvento({
    page_url: "https://exemplo.site/en/?utm_source=facebook&utm_campaign=qa",
    metadata: { query: { utm_medium: "cpc" } },
  });
  assert.equal(utm.utm_source, "facebook");
  assert.equal(utm.utm_campaign, "qa");
  assert.equal(utm.utm_medium, "cpc");
  assert.equal(utm.utm_origem, "jornada");
});

test("não escolhe UTM quando a jornada tem campanhas diferentes", () => {
  const escolhida = escolherUtmUnica([
    utmDeEvento({ page_url: "https://x/?utm_source=facebook&utm_campaign=a" }),
    utmDeEvento({ page_url: "https://x/?utm_source=facebook&utm_campaign=b" }),
  ]);
  assert.equal(escolhida, null);
});

test("completa só campo vazio e não apaga UTM do webhook", () => {
  const mesclado = mesclarUtmNoPayload(
    { metadata: { utm_source: "", src: "PPA123" } },
    {
      utm_source: "FB",
      utm_medium: "cpc",
      utm_campaign: "inverno",
      utm_content: null,
      utm_term: null,
      utm_origem: "jornada",
    },
  );
  const metadata = mesclado.metadata as Record<string, string>;
  assert.equal(metadata.utm_source, "FB");
  assert.equal(metadata.src, "PPA123");
  assert.equal(mesclado._utm_origem, "jornada");
});
