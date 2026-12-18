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

`FUNIL_PADRAO` deve apontar para um funil cadastrado com pixel de produtor
(`pixel_produtor`), senão todo Purchase sem host cai em `capi_retentativas` com
`sem pixel` (RN013). Só `insta` está cadastrado hoje.

## Atribuição de afiliado (pendência)

Os `ref` que a Perfect Pay manda (`PPA269AJ`, `PPA269AN`, `PPA269AR`, `PPA269KQ`)
**não existem** em `afiliado_codigos`; os códigos cadastrados são todos da
plataforma `paggins` (`GABRIE9726`, `AFF-0011`). Como a RN025 exige que o código
exista na plataforma `perfectpay`, venda de afiliado da Perfect Pay entra sem
atribuição (`codigo` nulo) e com `funil = perfectpay`, até o código ser
cadastrado. Verificado em 18/12 com `ref` real: `sem codigo`.

## Deploy

O servidor não lê a pasta local do projeto: ele clona o GitHub do site. Publicar
exige `commit` → `push` → `sincronizar_github`.

O site ficou no commit inicial por muito tempo (o `POST` remoto respondia
`{"error":"Invalid webhook token"}`, mensagem que só existia lá). Em 18/12 o
estado acumulado subiu no commit `490c6d6` e passou a rodar a versão atual.

Verificado no domínio publicado depois do deploy: token válido 200, sem HMAC
401, payload inválido 400, token errado 403, reentrega 200 `replay`, token
mascarado no log e nenhuma assinatura duplicada.

### Incidente 18/12 — 502 por dependência não instalada

Uma alteração de interface (tema claro/escuro) trouxe `next-themes`,
`lucide-react`, `tailwind-merge`, `clsx` e `@tailwindcss/postcss`. O `npm
install` do `server.js` só rodava quando `node_modules/next` não existia, então
dependência nova nunca chegava ao servidor: o build passou a falhar com
`Module not found`, o processo morria, subia e falhava de novo. Resultado: 20
falhas seguidas, webhook pausado pela Perfect Pay e site inteiro em 502.

Corrigido em `server.js`: o install agora dispara quando falta `next` **ou**
quando o hash do `package-lock.json` muda, com carimbo em `.next/CUPULA_DEPS`.
O `DEPLOY` continua sendo só o marcador de rebuild.

**Consequência operacional:** o `npm install` roda no start do processo. Build
que falhe no meio pode deixar o carimbo gravado; se faltar módulo depois, apagar
`.next/CUPULA_DEPS` (ou o `.next`) força o install de novo.

