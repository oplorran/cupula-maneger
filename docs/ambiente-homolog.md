# Ambiente de homologação

Ambiente separado de produção, usado só para validar o plano de finalização.
Não há usuários reais nele.

## Endereço

| Item | Valor |
|---|---|
| Domínio | `cupulamanager.online` |
| Site na Cúpula | `cupula-manager` (Node, porta 4118) |
| ID do domínio na Cúpula | `b3190cddfb1f` |
| Endereço provisório | `https://cupula-manager.cupulaserver.online` |
| Health check | `/api/health` |

## Estado do DNS

O domínio foi reservado e vinculado na Cúpula, mas ainda resolve para o
parking da Hostinger. Falta trocar os nameservers no registrador para:

```
apollo.ns.cloudflare.com
julissa.ns.cloudflare.com
```

Enquanto isso, `/api/health` só responde de verdade pelo endereço provisório.
`verificar_dominio` continua retornando `pending` até a propagação.

## Segredos

Os segredos deste ambiente são próprios e não reaproveitam produção.

`AUTH_SECRET` deriva a chave AES-256-GCM que cifra os tokens de pixel
(`lib/cripto.ts`). Ele **não** assina sessão: o id de sessão é aleatório e fica
no banco. Logo, rotacionar `AUTH_SECRET` obriga a re-cifrar todo
`pixel_produtor.pixel_token`, senão o painel passa a mostrar "sem token" e o
CAPI para de disparar.

Procedimento usado na troca:

1. Ler o token cifrado do banco.
2. Decifrar com o segredo antigo.
3. Cifrar com o novo.
4. Gravar a variável no site.
5. Regravar o `pixel_token` já cifrado com o novo segredo.

## Variáveis do site

As variáveis ficam no painel da Cúpula (`configurar_site`), não no repositório.
O `.env.local` local acompanha os mesmos valores para desenvolvimento.

## Deploy defasado (achado)

O site publicado roda o commit inicial do repositório, não a árvore local. Na
prática: `POST` com token no header devolve `{"error":"Invalid webhook token"}`,
mensagem que só existe no primeiro commit — todo o endurecimento do webhook
(header, HMAC, validação prévia) já está validado localmente e não está no ar.

O servidor não lê a pasta local do projeto; ele lê o clone do GitHub. Publicar
exige commit + `sincronizar_github`. Havia 84 arquivos pendentes quando isso foi
registrado, então o primeiro deploy será grande e precisa de revisão antes.

