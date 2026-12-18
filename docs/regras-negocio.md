# Regras de negócio — webhook e tracking

Regras extraídas do código já implementado. Cada uma leva identificador para
ser citada em teste, revisão e bug.

## Recebimento do webhook (Perfect Pay)

### RN001 — Segredo configurado é obrigatório

**Descrição:** sem `PERFECTPAY_WEBHOOK_TOKEN` o endpoint responde 503 e não
grava nada.

**Motivo:** sem token o webhook é público; qualquer POST grava venda aprovada
com valor arbitrário e dispara Purchase na Meta. Um deploy sem `.env` completo
vira porta aberta silenciosa.

**Exceção:** nenhuma.

### RN002 — Token pode vir por header ou pelo corpo

**Descrição:** o token é lido de `Authorization: Bearer <token>`, depois de
`x-webhook-token`, e por último do campo `token`/`api_token` do corpo.

**Motivo:** o painel da PerfectPay permite configurar o corpo, e remover o
fallback derrubaria integrações já no ar. Header vence quando os dois vêm.

**Recusa:** 403 `invalid_token`. A comparação é em tempo constante.

### RN003 — Corpo inválido é recusado com 400 antes de qualquer escrita

**Descrição:** o payload precisa ser objeto JSON com `code`/`transaction_code`,
`sale_status_enum` (ou `saleStatusEnum`) e `customer.email` válido. Falha em
qualquer um responde 400 com o motivo e **não** cria venda nem linha de log.

**Motivo:** `lerPedidoPerfect` inventava `PP_<timestamp>` e status `unknown` para
corpo vazio, então todo POST malformado virava venda fantasma. O 400 faz a
PerfectPay reentregar.

**Ordem:** o 400 vem antes do HMAC — corpo malformado é erro do chamador, não
falha de credencial.

### RN004 — Assinatura HMAC-SHA256, quando a origem assina

**Descrição:** se o POST trouxer `x-perfectpay-signature` (hex, com ou sem
prefixo `sha256=`) e existir `PERFECTPAY_WEBHOOK_SECRET`, a assinatura é
conferida sobre o corpo cru, junto com `x-perfectpay-timestamp` (segundos ou
milissegundos) dentro da janela de 300 s.

**Recusas:** 401 `assinatura_expirada` (fora da janela), 401
`assinatura_invalida`, 400 `timestamp_ausente`.

**Exceção:** a assinatura é OPCIONAL. A PerfectPay não assina o corpo, então
exigi-la recusaria toda entrega real dela. Sem o header a requisição segue (com
autenticação só pelo token) e a coluna fica nula. A decisão de conferir é por
requisição, não por ambiente: header presente e errado continua sendo 401 — não
passa como se fosse ausência, senão bastaria omitir para escapar da validação.

**Limite conhecido:** sem assinatura não existe prova de corpo cru, então não há
como detectar corpo antigo fora da janela. A proteção de reentrega passa a ser o
`order_code` (RN006) e não a assinatura (RN005).

### RN005 — Reentrega idêntica é reconhecida pela assinatura

**Descrição:** a assinatura aceita é gravada em `webhook_logs.assinatura`, com
índice único parcial. Corpo reenviado com a mesma assinatura responde 200
`replay: true` e não registra de novo.

**Motivo:** sem isso o gateway reenviava o mesmo corpo indefinidamente e cada
reentrega virava linha de auditoria.

**Exceção:** sem HMAC configurado a coluna é nula e a checagem de replay não
existe (índice parcial, senão todas as linhas conflitariam entre si).

### RN006 — Token mascarado no log de auditoria

**Descrição:** o `raw` gravado troca o valor do token por `abcd***wxyz` (4
primeiros e 4 últimos dígitos).

**Motivo:** a tabela é lida no painel e exportada em auditoria; com o token em
claro o segredo viaja junto para todo lugar que veja o log.

### RN007 — Expurgo de 30 dias

**Descrição:** o cron (`/api/cron/capi-retentativas`) apaga `webhook_logs` com
mais de 30 dias e informa `expurgados` na resposta.

**Motivo:** a tabela guarda o corpo cru de cada POST e cresce sem teto.

## Idempotência da venda

### RN008 — Pedido travado durante a decisão

**Descrição:** a checagem de venda já aprovada e a gravação acontecem na mesma
transação, com `SELECT ... FOR UPDATE` sobre `pedido`.

**Motivo:** o `SELECT` solto antes do `INSERT` deixava dois POSTs simultâneos
passarem e ambos dispararem Purchase. O `ON CONFLICT` salvava a linha, mas não
a duplicidade do evento na Meta.

### RN009 — Status terminal não volta

**Descrição:** `refunded` e `chargeback` nunca são sobrescritos. Um `pending`,
`abandoned` ou `unknown` atrasado não rebaixa uma venda `approved`.

**Motivo:** a PerfectPay reentrega fora de ordem; o rebaixamento tirava a venda
do faturamento.

### RN010 — Valor e comissão não são zerados por reentrega

**Descrição:** valor/comissão só são sobrescritos quando o payload traz valor
maior que zero; `0` vindo no corpo é ignorado em favor do que já estava gravado.

**Motivo:** reentrega sem `sale_amount` zerava uma venda aprovada, que saía do
faturamento com status `approved` valendo 0.

### RN011 — Funil é resolvido pelo host, não pelo `utm_campaign`

**Descrição:** o funil da venda vem do host (da `metadata.url` ou do domínio
dono do código do afiliado). `utm_campaign` só vale quando não há host.

**Motivo:** `utm_campaign` quase nunca é o slug; gravar cru deixava a venda com
um funil inexistente e o Purchase sem pixel.

**Completada pela RN020:** quando nem host nem slug existem, o funil cai em
`FUNIL_PADRAO` em vez do literal `perfectpay`.

## Purchase na CAPI

### RN012 — Venda aprovada dispara Purchase, com espera do resultado

**Descrição:** venda aprovada, não-crédito e com e-mail dispara o Purchase com
`await`. Falha da CAPI não derruba o webhook (a venda já está gravada; a
PerfectPay reentregaria e a venda voltaria).

### RN013 — Sem pixel não é descarte

**Descrição:** quando nenhum pixel resolve, o evento entra em
`capi_retentativas` com erro `sem pixel` e a venda continua gravada.

**Motivo:** antes `results` vazio fazia `deveRetentar` responder `false` e o
Purchase de uma venda aprovada evaporava sem fila e sem log.

### RN014 — IP do comprador vem do corpo

**Descrição:** `client_ip` (ou `customer.ip`) do payload vai em
`client_ip_address`; o IP do proxy só é usado quando o corpo não traz.

**Motivo:** o header do proxy entrega IPv6, que a Meta já recebia; o IPv4 do
comprador é sinal de correspondência e estava sendo descartado.

## Enriquecimento do Purchase (`/api/enrich-purchase`)

### RN015 — O enriquecimento é chaveado pelo e-mail

**Descrição:** o `fbc`/`fbp` enviados pelo navegador são gravados em
`enriquecimentos` (chave: e-mail em minúsculas) e repassados às vendas do mesmo
e-mail nas últimas 24 h. Não sobrescreve valor já gravado.

**Motivo:** o upsell roda depois do checkout e antes do webhook. Quando o dado
chega, a venda ainda pode não existir; quando o webhook chega, o dado pode não
ter chegado. Gravar só na venda perderia o caso "antes"; a tabela neutra atende
as duas ordens.

### RN016 — Formato do `fbc` é validado e completado

**Descrição:** `fbclid` cru vira `fb.1.<agora>.<fbclid>`; `fbc` fora de
`fb.<sub>.<ts>.<clid>` é recusado; `fbp` precisa de
`fb.<n>.<n>.<alfanumérico>`. Sem nenhum identificador válido a rota responde
200 sem gravar.

**Motivo:** o funil às vezes guarda só o `fbclid`. Valor torto vai para a Meta
e piora a correspondência em vez de melhorar.

### RN017 — Purchase já enviado sem `fbc` é reenviado

**Descrição:** se existe venda aprovada nas últimas 24 h cujo Purchase nunca
levou `fbc`, a rota reenvia usando o **pedido** como `event_id`.

**Motivo:** a Meta deduplica por `(event_name, event_id)`; com o pedido como id,
corrigir a correspondência não conta a compra duas vezes. O critério é "nenhum
envio com fbc", não `fb_success`, porque num ambiente sem pixel todo envio falha
e a fila de retentativa é quem resolve.

### RN018 — Rota pública com freio por IP

**Descrição:** `/api/enrich-purchase` não exige sessão (o comprador não tem),
aceita só e-mail + identificador e limita a 20 chamadas por minuto por IP
(HTTP 429), em memória do processo.

**Motivo:** sem freio é escrita livre em tabela pública. Em memória basta
enquanto houver instância única; com mais de uma, vira tabela — igual ao freio
de login.

## Integração do funil (`funil-molde`, CS-016)

### RN019 — `FUNNEL_API_BASE` ausente avisa no boot e responde 503

**Descrição:** o site sobe mesmo sem a variável (fail-open), mas o boot imprime
bloco de aviso, `/api/health` traz `apiCentral: false` e `/api/*` responde 503
nomeando a variável e o que fazer.

**Motivo:** era 404, que parece rota quebrada. O funil subia "no ar", o
visitante achava o erro primeiro e o deploy silencioso passava por saudável.

### RN020 — `FUNNEL_FUNIL_ID` divergente do config avisa no boot

**Descrição:** quando a env e o `funil` do `funnel.config.json` diferem, o boot
avisa qual valor vale (a env) e `/api/health` traz `funilDaEnv`,
`funilDoConfig` e `envDivergente`. A env continua vencendo.

**Motivo:** não quebra nada — e é por isso que passa despercebido. O funil serve
as próprias páginas, mas lê checkout, pixel, leads e track de OUTRO funil, então
o rastro todo vai para o lugar errado sem um único erro.

### RN021 — Protocolo idêntico em todos os funis, com hash

**Descrição:** `server.js` e `robo.js` são iguais em todos os funis. A cópia
grava `_protocolo.json` com hash do molde e
`_ferramentas/checar-protocolo.mjs` compara, falhando quando diverge ou quando o
marcador falta.

**Motivo:** a CS-016 dependia de memória. O hash transforma a regra em teste —
mudança nasce no molde e o divergente aparece por nome.

### RN022 — O proxy não repassa cabeçalhos de transporte

**Descrição:** `host`, `content-length`, `transfer-encoding` e `expect` são
removidos das requisições antes de encaminhar a `/api/*`. O `fetch` recalcula
todos.

**Motivo:** o `content-length` do visitante descreve um corpo que já foi
consumido no proxy; junto com `connection` o `fetch` morria em "other side
closed" e **todo POST via proxy virava 502** — lead e CAPI inclusive. Detalhe
que custou caro: `content-length: undefined` não é omitido pelo undici, ele manda
o header inválido, então a chave precisa ser apagada. `transfer-encoding:
chunked` e `expect: 100-continue` também são recusados. GET não sofria, o que
escondia o problema.

## Criptografia e segredos

### RN023 — Rotação de `AUTH_SECRET` falha em silêncio

**Descrição:** `AUTH_SECRET` deriva, por SHA-256, a chave AES-256-GCM de
`lib/cripto.ts`. O valor cifrado guarda só o prefixo de versão (`v1`), nunca a
chave: `decifrar` de um token cifrado com outro segredo cai no `catch`,
devolve `""` e o chamador trata como "sem token".

**Consequência:** trocar o segredo sem re-cifrar faz **todo pixel de domínio
sumir de uma vez** — o CAPI para de sair e o Purchase vai para a fila de
retentativa, sem erro novo no log (é o mesmo caminho de um domínio sem token,
previsto em RN de pixel).

**Requisito da rotação:** re-cifrar com o segredo novo as colunas
`pixel_produtor.pixel_token`, `afiliado_dominios.pixel_token` e
`dominios_sistema.pixel_token` antes de o processo subir com o valor novo.

**Pendência conhecida (fora do plano de finalização):** não existe versão de
chave no envelope. Guardar o id da chave em vez do prefixo fixo `v1` permitiria
rotação com dois segredos ativos e `decifrar` saberia qual usar.

## Contrato real do payload (18/12)

O webhook real da Perfect Pay não segue só o formato documentado: manda
`metadata._fbc` (com underscore), `metadata.ref`, `sale_status_enum` textual em
parte das entregas e `product` como objeto. Medido em 65 entregas de 18/12.

### RN024 — `sale_status_enum` aceita o rótulo textual

**Descrição:** além do enum numérico documentado, o status é lido do rótulo
textual (`approved`, `rejected`, `charged_back`...), sem diferenciar caixa.
`sale_status_detail` continua refinando reembolso e chargeback.

**Motivo:** 5 das 65 entregas reais vieram com `"approved"` textual. O mapa só
tinha chaves numéricas, então o rótulo virava `unknown`: a venda não disparava
Purchase (que exige `approved`) e entrava no faturamento valendo zero.

**Exceção:** `rejected` é gravado como `cancelled` porque é o vocabulário
comparado literalmente pelo painel, dashboard e `afiliado-desempenho`; gravar
`rejected` cru tiraria a venda da receita em silêncio.

### RN025 — `ref` só atribui afiliado se for código real da plataforma

**Descrição:** o código vem de `commission[affiliate].affiliation_code`, depois
`metadata.ref`, depois `metadata.src`/`utm_source`. O `ref` só é aplicado se
começar com `PPA` **e** existir em `afiliado_codigos` com
`plataforma = 'perfectpay'`, comparado sem caixa.

**Motivo:** `codigo` não é rótulo: define afiliado, comissão e, via
`hostDoCodigo`, o domínio e o PIXEL do Purchase. `ref` de produtor ou inventado
troca o pixel de destino e credita comissão a ninguém.

**Exceção:** falha de banco na consulta mantém a atribuição (fail-open), porque
descartar por indisponibilidade perde a comissão do afiliado.

### RN026 — `_fbc`/`_fbp` são lidos e normalizados

**Descrição:** `fbc` vem de `metadata._fbc`, depois `metadata.fbc`, depois
`metadata.fbclid` cru; `fbp` vem de `metadata._fbp`/`metadata.fbp`. Os dois
passam por normalização de forma e o inválido vira nulo.

**Motivo:** a Perfect Pay manda `_fbc` com underscore e o código só lia `fbc`,
então o Purchase saía sem o parâmetro de atribuição. `fbclid` cru no banco
ficaria fora da forma `fb.<sub>.<ts>.<clid>` da RN016.

### RN027 — Status fora do mapa grava como `unknown`, não recusa

**Descrição:** `sale_status_enum` numérico ou textual desconhecido vira
`unknown` e a venda é gravada.

**Motivo:** um status novo da Perfect Pay não pode fazer a venda nunca nascer.
`unknown` não rebaixa `approved` (RN009), então o dano de aceitar é menor que o
de recusar.

### RN028 — Recusa é registrada na auditoria

**Descrição:** 400/401/403 gravam `webhook_logs.recusa` no formato
`<status>:<motivo>` antes de responder.

**Motivo:** a recusa acontece antes da inserção de auditoria, então token errado
ou payload sem pedido não deixava rastro e só restava adivinhar. `payload` que
nem chega a ser objeto (`[]`, JSON quebrado) não grava, porque não há o que
auditar.

### RN029 — `FUNIL_PADRAO` é o último recurso do funil

**Descrição:** a ordem é host > código de afiliado (RN011) > `utm_campaign` >
`FUNIL_PADRAO`, aplicada sobre o literal `perfectpay`.

**Motivo:** `utm_campaign` cru e `perfectpay` não são slug; sem padrão a venda
cai em funil inexistente e o Purchase fica sem pixel. Só existe um funil
cadastrado hoje.

**Exceção:** sem `FUNIL_PADRAO` o comportamento antigo (literal `perfectpay`)
continua valendo.
