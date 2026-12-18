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

### RN004 — Assinatura HMAC-SHA256, quando o segredo existe

**Descrição:** com `PERFECTPAY_WEBHOOK_SECRET` configurado, o POST precisa de
`x-perfectpay-signature` (hex, com ou sem prefixo `sha256=`) calculada sobre o
corpo cru, e de `x-perfectpay-timestamp` (segundos ou milissegundos).

**Recusas:** 401 `assinatura_ausente`, 401 `assinatura_expirada` (fora da janela
de 300 s), 401 `assinatura_invalida`, 400 `timestamp_ausente`.

**Exceção:** sem o segredo a assinatura não é exigida. O painel da PerfectPay
nem sempre oferece assinatura; torná-la obrigatória sem a origem mandar
derrubaria todas as vendas.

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
