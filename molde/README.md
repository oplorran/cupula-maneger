# Funil Molde (Express JS) — Cúpula Manager

Modelo padrão de funil. Todo funil novo é um projeto Express independente que
segue este mesmo protocolo de integração com a Cúpula Manager (CS-013..CS-016).

## Separação (CS-016)

- **Protocolo de integração** (`server.js` + `robo.js`): idêntico em todos os funis.
  Injeta o pixel do domínio, o modo do funil, o robô de teste e faz proxy de
  `/api/*` para a Cúpula Manager.
- **Funil em si** (`public/`, `funnel.config.json`): páginas, textos e visual
  específicos de cada funil.

## Variáveis de ambiente

| Variável | Descrição |
|---|---|
| `PORT` | Porta (padrão 3200) |
| `FUNNEL_API_BASE` | URL da Cúpula Manager (ex.: `https://cupula-manager.cupulaserver.online`) |
| `FUNNEL_MOLDE_ID` | Id do funil cadastrado no painel (padrão: `molde`) |
| `FUNNEL_MODO` | `afiliado` (padrão) ou `produtor` |
| `PIXELS` | Fallback local `{"host":"pixelId"}` (JSON) |
| `FB_PIXEL_ID` | Fallback local quando não há `PIXELS` |
| `CLOAKING_*` | Configuração opcional do cloaking (desligado por padrão) |

## Endpoints consumidos na Cúpula

- `GET /api/checkout/gateway?funil=&idioma=&slot=&aff=` — checkout da página, já com o código do afiliado no parâmetro certo da plataforma (`aff` na Paggins, `ref`+`src` na Perfect Pay).
- `GET /api/pixel?host=` — pixel do domínio (o token nunca sai da Cúpula).
- `POST /api/capi/event` — eventos para a Meta via CAPI.
- `POST /api/leads` e `POST /api/track` — lead e jornada do visitante.

## Como usar para adaptar um funil novo

1. Copie a pasta `molde/` para `nova_cupula/<nome-do-funil>`.
2. Troque `funnel.config.json` (`nome`, `descricao`, `hub`).
3. Substitua o conteúdo de `public/` pelas páginas reais do funil, preservando
   o visual. Nos botões de compra, peça o checkout o gateway pelo
   `/api/checkout/gateway` (exemplo de chamada em `public/index.html`).
4. Cadastre o funil e os checkouts no painel admin da Cúpula Manager.
5. No ambiente do funil, configure `FUNNEL_API_BASE` e `FUNNEL_MOLDE_ID`.
