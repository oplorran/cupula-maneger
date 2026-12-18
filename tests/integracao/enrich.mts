// Enriquecimento: grafia do fbc, freio por IP e reenvio sem duplicar.
import type { Api } from "./_tipos.ts";

export async function casos({ ok, sql, enrich, rotas }: Api) {
  const email = `it-enrich-${Date.now()}@teste.local`;
  const fbcBom = "fb.1.1700000000000.IwARabc123456";
  const pedido = `IT-EN-${Date.now()}`;

  let r = await rotas.enrich(enrich({ fbc: fbcBom }));
  ok("exige email -> 400", r.status === 400, `veio ${r.status}`);

  r = await rotas.enrich(enrich({ email }));
  const vazio = await r.json();
  ok("sem identificador responde ok sem gravar", r.status === 200 && vazio.atualizadas === 0, JSON.stringify(vazio));

  r = await rotas.enrich(enrich({ email, fbc: "IwARzzzz9999" }));
  ok("fbclid cru aceito", r.status === 200, `veio ${r.status}`);
  let linha = await sql(`SELECT fbc FROM enriquecimentos WHERE email = $1`, [email]);
  ok("fbclid cru virou fbc completo", /^fb\.1\.\d+\.IwARzzzz9999$/.test(String(linha[0]?.fbc || "")), String(linha[0]?.fbc));

  r = await rotas.enrich(enrich({ email, fbc: "fb.1.abc" }));
  linha = await sql(`SELECT fbc FROM enriquecimentos WHERE email = $1`, [email]);
  ok("fbc invalido nao sobrescreve", !/fb\.1\.abc$/.test(String(linha[0]?.fbc || "")), String(linha[0]?.fbc));

  // Freio por IP: a 21a chamada do mesmo IP na janela e recusada.
  let bloqueou = false;
  for (let i = 0; i < 25; i++) {
    const x = await rotas.enrich(enrich({ email: `it-limite-${i}@qa.local` }, "198.51.100.7"));
    if (x.status === 429) {
      bloqueou = true;
      break;
    }
  }
  ok("freia rajada do mesmo IP", bloqueou);

  // Reenvio: venda aprovada sem fbc. O Purchase tem que sair com o PEDIDO como
  // event_id, senao a Meta conta duas compras.
  await sql(
    `INSERT INTO vendas (pedido, email, produto, valor, moeda, status, funil, idioma)
     VALUES ($1, $2, 'QA', 50, 'BRL', 'approved', 'insta', 'en')`,
    [pedido, email],
  );
  await sql(
    `INSERT INTO capi_event_logs (event_name, event_id, pedido, fb_success, email, erro)
     VALUES ('Purchase', $1, $1, false, $2, 'sem pixel')`,
    [pedido, email],
  );
  await sql(`DELETE FROM capi_event_logs WHERE pedido = $1`, [pedido]);

  r = await rotas.enrich(enrich({ email, fbc: fbcBom }));
  const d = await r.json();
  ok("rota responde no reenvio", r.status === 200, JSON.stringify(d));

  const logs = await sql(`SELECT event_id FROM capi_event_logs WHERE pedido = $1`, [pedido]);
  ok("reenviou usando o pedido como event_id", logs.length >= 1 && logs[0].event_id === pedido, JSON.stringify(logs));

  const antes = logs.length;
  await rotas.enrich(enrich({ email, fbc: fbcBom }));
  const depois = await sql(`SELECT event_id FROM capi_event_logs WHERE pedido = $1`, [pedido]);
  ok("nao reenvia de novo quando ja ha envio com fbc", depois.length === antes, `${antes} -> ${depois.length}`);
}
