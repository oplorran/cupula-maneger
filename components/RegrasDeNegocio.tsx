"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  FileCode2,
  Filter,
  Search,
  Shield,
  ShoppingCart,
  Webhook,
  Zap,
  Globe,
  Users,
  Lock,
  Server,
  BarChart3,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle, MetricCard, SectionCard } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge, type EstadoSelo } from "@/components/ui/status-badge";
import { Tabs, TabPanel } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

/* ═══════════════════════════════════════════════════════════════
   DADOS — 103 regras mapeadas em 9 domínios
   ═══════════════════════════════════════════════════════════════ */

type Criticidade = "alta" | "media" | "baixa";

interface Regra {
  id: string;
  nome: string;
  desc: string;
  condicao: string;
  comportamento: string;
  excecoes: string;
  arquivos: string[];
  criticidade: Criticidade;
}

interface Dominio {
  id: string;
  titulo: string;
  icone: React.ReactNode;
  regras: Regra[];
}

const DOMINIOS: Dominio[] = [
  {
    id: "vendas",
    titulo: "Vendas",
    icone: <ShoppingCart className="size-4" />,
    regras: [
      { id: "RN-001", nome: "Idempotência por pedido", desc: "Cada venda é identificada pelo campo pedido (transaction code). Reentregas fazem upsert, não duplicam.", condicao: "INSERT em vendas com pedido já existente", comportamento: "ON CONFLICT atualiza campos permitidos", excecoes: "Nenhuma — idempotência absoluta", arquivos: ["api/webhooks/perfectpay/route.ts", "lib/schema.ts"], criticidade: "alta" },
      { id: "RN-002", nome: "Status terminal imutável", desc: "Status refunded e chargeback nunca retrocedem. Nenhum webhook posterior pode rebaixá-los.", condicao: "vendas.status IN (refunded, chargeback)", comportamento: "CASE mantém status terminal no ON CONFLICT", excecoes: "Nenhuma", arquivos: ["api/webhooks/perfectpay/route.ts"], criticidade: "alta" },
      { id: "RN-003", nome: "Aprovado não rebaixa", desc: "pending, abandoned, unknown não derrubam uma venda approved.", condicao: "EXCLUDED.status IN (pending, abandoned, unknown) AND vendas.status = approved", comportamento: "Status permanece approved", excecoes: "refunded e chargeback PODEM sobrescrever approved", arquivos: ["api/webhooks/perfectpay/route.ts"], criticidade: "alta" },
      { id: "RN-004", nome: "Valor nunca zera", desc: "Reentrega sem sale_amount (valor=0) não zera venda com valor gravado.", condicao: "EXCLUDED.valor > 0", comportamento: "Valor/comissão só sobrescritos se novo > 0", excecoes: "Valor 0 original é mantido", arquivos: ["api/webhooks/perfectpay/route.ts"], criticidade: "alta" },
      { id: "RN-005", nome: "Mapeamento de status", desc: "sale_status_enum normalizado para vocabulário interno: unknown, pending, approved, cancelled, refunded, chargeback, abandoned.", condicao: "Todo webhook", comportamento: "Mapa numérico e textual. sale_status_detail com chargeback/refund prevalece", excecoes: "Enum desconhecido vira unknown", arquivos: ["lib/perfectpay.ts"], criticidade: "media" },
      { id: "RN-006", nome: "Detecção de crédito", desc: "Produtos de crédito/recarga não disparam Purchase e recebem comissão zerada.", condicao: "Nome/code contém credito, credits, top.up, recarga ou external começa com app:", comportamento: "credito=true, comissão=0, sem CAPI", excecoes: "Nenhuma", arquivos: ["lib/perfectpay.ts", "api/webhooks/perfectpay/route.ts"], criticidade: "media" },
      { id: "RN-007", nome: "Dedup de Purchase na transação", desc: "Reentrega de venda já approved detectada com SELECT FOR UPDATE.", condicao: "pedido.status=approved e anterior.status=approved", comportamento: "Retorna deduped:true sem regravar", excecoes: "Se anterior não era approved, grava normalmente", arquivos: ["api/webhooks/perfectpay/route.ts"], criticidade: "alta" },
      { id: "RN-008", nome: "Campos nunca perdem dado", desc: "email, nome, telefone, codigo, fbc, fbp usam COALESCE: reentrega com null não apaga.", condicao: "ON CONFLICT em vendas", comportamento: "Preserva valor anterior se novo for null", excecoes: "Nenhuma", arquivos: ["api/webhooks/perfectpay/route.ts"], criticidade: "alta" },
      { id: "RN-009", nome: "Host pixel imutável após Purchase", desc: "Após existir Purchase em capi_event_logs, o host_pixel fica congelado.", condicao: "EXISTS Purchase em capi_event_logs para o pedido", comportamento: "CASE mantém host_pixel/host_origem inalterados", excecoes: "Nenhuma", arquivos: ["api/webhooks/perfectpay/route.ts"], criticidade: "alta" },
      { id: "RN-010", nome: "Teste ignorado", desc: "Webhooks marcados como teste não gravam venda.", condicao: "body.test || body.is_test", comportamento: "Responde test:true sem gravação", excecoes: "Nenhuma", arquivos: ["api/webhooks/perfectpay/route.ts"], criticidade: "baixa" },
      { id: "RN-011", nome: "Resolução de funil por prioridade", desc: "Funil segue: host resolvido > ref (código) > utm_campaign. Literal perfectpay é substituído pelo FUNIL_PADRAO.", condicao: "Todo webhook", comportamento: "funilDoEvento() consulta funilDoHost primeiro", excecoes: "Nenhuma", arquivos: ["api/webhooks/perfectpay/route.ts", "lib/capi.ts"], criticidade: "media" },
    ],
  },
  {
    id: "webhooks",
    titulo: "Webhooks PerfectPay",
    icone: <Webhook className="size-4" />,
    regras: [
      { id: "RN-012", nome: "Token fail-closed", desc: "Sem PERFECTPAY_WEBHOOK_TOKEN configurado = 503. Token errado = 403.", condicao: "Todo POST /api/webhooks/perfectpay", comportamento: "Comparação timing-safe de Bearer, x-webhook-token ou campo token", excecoes: "Nenhuma", arquivos: ["lib/webhook-auth.ts"], criticidade: "alta" },
      { id: "RN-013", nome: "HMAC opcional mas validada", desc: "Se PERFECTPAY_WEBHOOK_SECRET configurado E header x-perfectpay-signature presente, valida HMAC-SHA256.", condicao: "Header presente + secret configurado", comportamento: "Assinatura errada=401. Timestamp na janela de 300s", excecoes: "Sem secret ou sem header, aceita", arquivos: ["lib/webhook-auth.ts"], criticidade: "alta" },
      { id: "RN-014", nome: "Payload mínimo", desc: "Payload precisa ter pedido, status e email válido.", condicao: "Antes da gravação", comportamento: "Falta = 400 com motivo específico", excecoes: "Nenhuma", arquivos: ["lib/webhook-auth.ts"], criticidade: "alta" },
      { id: "RN-015", nome: "Auditoria de recusas", desc: "Webhooks recusados gravados em webhook_logs com coluna recusa.", condicao: "Qualquer recusa", comportamento: "Grava raw/payload/headers/IP + motivo da recusa", excecoes: "Falha no INSERT não bloqueia resposta", arquivos: ["api/webhooks/perfectpay/route.ts"], criticidade: "media" },
      { id: "RN-016", nome: "Dedup por HMAC (replay)", desc: "Reentrega com mesma assinatura HMAC detectada pelo índice único.", condicao: "HMAC habilitado + mesma assinatura", comportamento: "Responde replay:true sem processar", excecoes: "Sem HMAC, cai na idempotência do pedido", arquivos: ["api/webhooks/perfectpay/route.ts", "lib/schema.ts"], criticidade: "media" },
      { id: "RN-017", nome: "Mascaramento de token nos logs", desc: "Campos token e api_token mascarados antes de gravar no webhook_logs.raw.", condicao: "Sempre que grava raw", comportamento: "Primeiros 4 + *** + últimos 4 chars", excecoes: "Nenhuma", arquivos: ["lib/webhook-auth.ts"], criticidade: "media" },
      { id: "RN-018", nome: "Código de afiliado por prioridade", desc: "Código segue: commission.affiliation_code (PPA*) > metadata.ref > metadata.src/utm_source.", condicao: "Todo webhook com comissão/metadata", comportamento: "lerPedidoPerfect() consolida e retorna vencedor", excecoes: "Sem PPA válido = codigo null", arquivos: ["lib/perfectpay.ts"], criticidade: "alta" },
      { id: "RN-019", nome: "Validação de código no banco", desc: "ref só vale se registrado em afiliado_codigos da plataforma perfectpay com prefixo PPA.", condicao: "Todo código extraído", comportamento: "Consulta banco. Inexistente retorna null", excecoes: "Se banco fora, mantém código", arquivos: ["lib/perfectpay-codigo.ts"], criticidade: "alta" },
      { id: "RN-020", nome: "Normalização de fbc", desc: "_fbc só aceito no formato fb.<sub>.<ts>.<fbclid>. fbclid cru é convertido.", condicao: "Todo fbc recebido", comportamento: "normalizarFbc() valida e converte", excecoes: "Formato inválido = null", arquivos: ["lib/perfectpay.ts", "lib/enriquecimento.ts"], criticidade: "media" },
      { id: "RN-021", nome: "Normalização de fbp", desc: "_fbp só aceito no formato fb.\\d+.\\d+.<id>.", condicao: "Todo fbp recebido", comportamento: "Regex valida. Inválido = null", excecoes: "Nenhuma", arquivos: ["lib/perfectpay.ts", "lib/enriquecimento.ts"], criticidade: "baixa" },
      { id: "RN-022", nome: "Postback = alias do webhook", desc: "/api/postback/perfectpay é reexport direto da rota de webhook.", condicao: "POST /api/postback/perfectpay", comportamento: "Redireciona para webhook.POST", excecoes: "Nenhuma", arquivos: ["api/postback/perfectpay/route.ts"], criticidade: "baixa" },
    ],
  },
  {
    id: "capi",
    titulo: "CAPI (Meta Conversions API)",
    icone: <Zap className="size-4" />,
    regras: [
      { id: "RN-023", nome: "Purchase só em aprovação", desc: "Evento Purchase enviado apenas quando status=approved, email existe e não é crédito.", condicao: "!credito && status=approved && email", comportamento: "Chama compraNoCapi()", excecoes: "Pendente, cancelada ou crédito = sem Purchase", arquivos: ["api/webhooks/perfectpay/route.ts"], criticidade: "alta" },
      { id: "RN-024", nome: "Hash SHA-256 de dados pessoais", desc: "Email, telefone, nome etc. hasheados em SHA-256 conforme exigência Meta.", condicao: "Todo envio à CAPI", comportamento: "Normaliza (lowercase, sem acento, trim) + SHA-256", excecoes: "Nenhuma", arquivos: ["lib/capi.ts"], criticidade: "alta" },
      { id: "RN-025", nome: "Eventos ruidosos filtrados", desc: "ScrollDepth, TimeOnPage, ExitIntent, FormStart, ButtonClick, BackOffer ignorados.", condicao: "eventName no set RUIDOSOS", comportamento: "Responde skipped:true", excecoes: "Nenhuma", arquivos: ["lib/capi.ts"], criticidade: "baixa" },
      { id: "RN-026", nome: "Pixel por prioridade de fonte", desc: "Pixel segue: pixel_produto > pixel do domínio > pixel do produtor.", condicao: "Todo envio Purchase/evento", comportamento: "pixelDoProduto() primeiro, depois escolherPixels()", excecoes: "Sem pixel = enfileira para retentativa", arquivos: ["lib/capi.ts", "lib/pixel-regra.ts", "lib/pixel-resolver.ts"], criticidade: "alta" },
      { id: "RN-027", nome: "Retentativa com backoff", desc: "Falha de rede, 5xx, 429 ou token ausente enfileira em capi_retentativas. Até 5 tentativas.", condicao: "deveRetentar(): success=false E (status=0|≥500|429)", comportamento: "Backoff: 1, 5, 15, 60, 240 min. Após 5ª = esgotado", excecoes: "Nenhuma", arquivos: ["lib/capi.ts"], criticidade: "alta" },
      { id: "RN-028", nome: "Timeout de 10s", desc: "Requisição à Graph API tem AbortSignal.timeout(10000).", condicao: "Todo fetch à Meta", comportamento: "Timeout = falha que entra na fila", excecoes: "Nenhuma", arquivos: ["lib/capi.ts"], criticidade: "media" },
      { id: "RN-029", nome: "Log completo de eventos", desc: "Todo evento (sucesso ou falha) grava em capi_event_logs.", condicao: "Sempre após envio", comportamento: "registrarLog() insere. Falha de log não derruba envio", excecoes: "Nenhuma", arquivos: ["lib/capi.ts"], criticidade: "media" },
      { id: "RN-030", nome: "Dedup por event_id", desc: "Todo evento recebe event_id (pedido para Purchase, ou gerado). Meta deduplica.", condicao: "Todo envio", comportamento: "Usa pedido como event_id para Purchase", excecoes: "Nenhuma", arquivos: ["lib/capi.ts"], criticidade: "alta" },
      { id: "RN-031", nome: "Host da venda: sck > URL > código", desc: "Domínio que decide funil/pixel segue: visitor_id (sck) > URL do metadata > código do afiliado.", condicao: "Todo webhook", comportamento: "resolverHostDaVenda() tenta cada fonte em ordem", excecoes: "Domínio removido avança para próxima fonte", arquivos: ["lib/visitor-dominio.ts"], criticidade: "alta" },
      { id: "RN-032", nome: "Vínculo visitante-domínio", desc: "Tracking grava visitor_id vinculado ao domínio real da visita, se for de afiliado ativo.", condicao: "visitor_id válido + host de afiliado ativo", comportamento: "INSERT em visitor_dominios com ON CONFLICT", excecoes: "Falha de banco não derruba tracking", arquivos: ["lib/visitor-dominio.ts", "api/track/route.ts"], criticidade: "media" },
      { id: "RN-033", nome: "Status snapshot na visita", desc: "Status do domínio no momento da visita é gravado. Domínio ativo na visita mantém pixel.", condicao: "Resolução por sck", comportamento: "pixelDoHost aceita statusNoVinculo=ativo", excecoes: "Nenhuma", arquivos: ["lib/visitor-dominio.ts", "lib/pixel-resolver.ts"], criticidade: "media" },
      { id: "RN-034", nome: "Retenção 30 dias", desc: "visitor_dominios e webhook_logs expurgados após 30 dias pelo cron.", condicao: "Execução do cron", comportamento: "DELETE com criado_em < now() - 30 days", excecoes: "Nenhuma", arquivos: ["lib/visitor-dominio.ts", "api/cron/capi-retentativas/route.ts"], criticidade: "baixa" },
    ],
  },
  {
    id: "checkout",
    titulo: "Checkout Gateway",
    icone: <Globe className="size-4" />,
    regras: [
      { id: "RN-035", nome: "Funil ativo obrigatório", desc: "Gateway só serve funis existentes e com ativo=true.", condicao: "GET /api/checkout/gateway", comportamento: "Funil inexistente/inativo = 404", excecoes: "Nenhuma", arquivos: ["api/checkout/gateway/route.ts"], criticidade: "alta" },
      { id: "RN-036", nome: "Idioma publicado", desc: "Só idiomas listados em funis.idiomas são servidos.", condicao: "Parâmetro idioma", comportamento: "Ausente da lista = 404. Default = en", excecoes: "Nenhuma", arquivos: ["api/checkout/gateway/route.ts"], criticidade: "media" },
      { id: "RN-037", nome: "Afiliado por aff=", desc: "Afiliado identificado por aff ou ref, resolvido via identidade interna.", condicao: "Parâmetro aff presente", comportamento: "donoDoCodigo() busca. Desconhecido = 404", excecoes: "Nenhuma", arquivos: ["api/checkout/gateway/route.ts", "lib/afiliado-identidade.ts"], criticidade: "alta" },
      { id: "RN-038", nome: "Funil liberado para afiliado", desc: "Afiliado precisa ter funil liberado em afiliado_funis.", condicao: "Afiliado + funil", comportamento: "Sem liberação = 403", excecoes: "Nenhuma", arquivos: ["api/checkout/gateway/route.ts"], criticidade: "alta" },
      { id: "RN-039", nome: "Código por slot (produto)", desc: "Cada slot exige código próprio do afiliado. Sem código = checkout sem afiliado.", condicao: "Afiliado + plataforma", comportamento: "codigoParaSlot() busca. Sem código = 409", excecoes: "Plataforma não suportada = fallback sem código", arquivos: ["api/checkout/gateway/route.ts", "lib/afiliado-codigos.ts"], criticidade: "alta" },
      { id: "RN-040", nome: "Código injetado no link", desc: "Código injetado conforme plataforma: Paggins usa aff=, PerfectPay usa ref=+src=.", condicao: "Código encontrado", comportamento: "aplicarCodigo() adiciona params na URL", excecoes: "Plataforma não suportada = sem código", arquivos: ["lib/plataforma.ts"], criticidade: "media" },
      { id: "RN-041", nome: "Sem afiliado = link puro", desc: "Sem aff no request, gateway devolve checkout sem código.", condicao: "aff ausente", comportamento: "Retorna com aff_aplicado:false", excecoes: "Nenhuma", arquivos: ["api/checkout/gateway/route.ts"], criticidade: "baixa" },
      { id: "RN-042", nome: "Checkout cadastrado", desc: "O trio (funil, idioma, produto) precisa existir em checkout_links. A linha pode existir com link vazio.", condicao: "GET /api/checkout/gateway e GET /api/checkout/pagina", comportamento: "Linha ausente = 404 checkout_nao_encontrado", excecoes: "Link vazio não é inexistente; segue RN-113", arquivos: ["api/checkout/gateway/route.ts", "api/checkout/pagina/route.ts", "lib/checkout-mapa.ts", "lib/checkout-oferta.ts"], criticidade: "alta" },
      { id: "RN-113", nome: "Checkout vazio não abre pagamento", desc: "Slot cadastrado com link vazio ou só espaços permanece no catálogo, mas não gera URL.", condicao: "Linha encontrada e trim(link) vazio", comportamento: "Gateway = 409 checkout_vazio, sem URL. Em /pagina, o item sai ok:false, motivo checkout_vazio, sem URL", excecoes: "Sem aff a recusa continua; não há link puro para slot vazio", arquivos: ["lib/checkout-oferta.ts", "api/checkout/gateway/route.ts", "api/checkout/pagina/route.ts"], criticidade: "alta" },
      { id: "RN-114", nome: "Página sem checkout pagável", desc: "/pagina distingue página sem linha, página só com slots vazios e página mista.", condicao: "GET /api/checkout/pagina após página cadastrada", comportamento: "Zero linhas = 404 checkout_nao_encontrado. Todas vazias = 409 checkout_vazio. Mista = 200, com itens preenchidos e vazios na mesma lista", excecoes: "Falha de afiliado continua nas regras já existentes", arquivos: ["api/checkout/pagina/route.ts", "lib/checkout-mapa.ts", "lib/checkout-oferta.ts"], criticidade: "alta" },
      { id: "RN-043", nome: "Cache desabilitado", desc: "Todas as respostas têm Cache-Control: no-store.", condicao: "Toda resposta", comportamento: "Header no-store em todas", excecoes: "Nenhuma", arquivos: ["api/checkout/gateway/route.ts"], criticidade: "baixa" },
      { id: "RN-110", nome: "Página cadastrada no funil", desc: "Página de venda existe em funil_paginas. O caminho é o data-pagina do HTML, sem idioma.", condicao: "Cadastro de página ou busca de checkout", comportamento: "Caminho único por funil. Página ausente = 404 pagina_nao_cadastrada", excecoes: "Nenhuma", arquivos: ["api/admin/paginas/route.ts", "lib/pagina-mapa.ts", "lib/checkout-oferta.ts"], criticidade: "alta" },
      { id: "RN-111", nome: "Checkout só em página cadastrada", desc: "O checkout escolhe uma página do catálogo. Texto livre não grava.", condicao: "POST /api/admin/checkouts", comportamento: "Página fora do catálogo = 400 pagina_nao_cadastrada", excecoes: "Nenhuma", arquivos: ["api/admin/checkouts/route.ts", "lib/checkout-mapa.ts"], criticidade: "alta" },
      { id: "RN-112", nome: "Robô abre a URL pedida", desc: "O robô aceita URL com caminho e parâmetros, mostra o endereço usado e só carrega host do funil, domínio ligado ou local.", condicao: "Rodar o robô de teste", comportamento: "URL de outro host = 400 url_invalida. Parâmetros da URL seguem até o checkout. A partir de /en/ o robô usa o usuário informado, atravessa a análise e a caixa de entrada e chega ao checkout", excecoes: "Sem URL, usa a entrada do idioma. No painel local o Insta abre em localhost:3100", arquivos: ["components/RoboTeste.tsx", "lib/robo-url.ts", "api/robo/sessao/route.ts", "funis/insta/robo.js"], criticidade: "alta" },
    ],
  },
  {
    id: "enrich",
    titulo: "Enriquecimento / Tracking",
    icone: <BarChart3 className="size-4" />,
    regras: [
      { id: "RN-044", nome: "Enriquecimento pós-checkout", desc: "Upsell captura fbc/fbp do navegador, grava em enriquecimentos e repassa para vendas.", condicao: "POST com email + identificador", comportamento: "guardarEnriquecimento() + repassarParaVendas()", excecoes: "Sem dados = atualizadas:0", arquivos: ["api/enrich-purchase/route.ts", "lib/enriquecimento.ts"], criticidade: "alta" },
      { id: "RN-045", nome: "Reenvio de Purchase com fbc", desc: "Se Purchase saiu sem fbc, enriquecimento reenvia com mesmo event_id.", condicao: "fbc/fbp presente + vendas approved sem Purchase com fbc", comportamento: "Busca até 3 vendas e reenvia", excecoes: "Falha individual não derruba rota", arquivos: ["api/enrich-purchase/route.ts"], criticidade: "alta" },
      { id: "RN-046", nome: "Rate limit por IP", desc: "Enriquecimento limita 20 req/IP/60s em memória.", condicao: "Todo POST", comportamento: "Excedeu = 429. Mapa limpa acima de 5000", excecoes: "Nenhuma", arquivos: ["lib/enriquecimento.ts"], criticidade: "media" },
      { id: "RN-047", nome: "Tracking de eventos", desc: "/api/track grava eventos de navegação em funnel_events.", condicao: "POST com event não vazio", comportamento: "INSERT em funnel_events", excecoes: "Sem event = 400", arquivos: ["api/track/route.ts"], criticidade: "baixa" },
      { id: "RN-048", nome: "Captura de leads", desc: "/api/leads grava leads com visitor_id, email, phone, UTMs, fbc, fbp.", condicao: "POST com email OU phone", comportamento: "INSERT em leads", excecoes: "Sem ambos = 400", arquivos: ["api/leads/route.ts"], criticidade: "baixa" },
      { id: "RN-049", nome: "Pixel público sem token", desc: "/api/pixel retorna apenas pixel_id, NUNCA o token.", condicao: "GET com host", comportamento: "Resolve pixelDoHost() e retorna só pixel_id", excecoes: "Nenhuma", arquivos: ["api/pixel/route.ts"], criticidade: "alta" },
      { id: "RN-050", nome: "Cron autenticado", desc: "Cron de retentativas exige CRON_TOKEN. Sem token = 503. Comparação timing-safe.", condicao: "GET /api/cron/capi-retentativas", comportamento: "Token errado = 401. Limite 1-200, default 20", excecoes: "Nenhuma", arquivos: ["api/cron/capi-retentativas/route.ts"], criticidade: "alta" },
    ],
  },
  {
    id: "admin",
    titulo: "Administração",
    icone: <Shield className="size-4" />,
    regras: [
      { id: "RN-101", nome: "CRUD de funis com cascade", desc: "Remoção de funil leva junto checkouts, liberações de afiliado e códigos vinculados.", condicao: "POST /api/admin/funis com remover:true", comportamento: "Transação atômica: deleta checkouts, afiliado_funis, afiliado_codigos, pixel_produtor, depois o funil", excecoes: "Nenhuma", arquivos: ["api/admin/funis/route.ts"], criticidade: "alta" },
      { id: "RN-102", nome: "Funil precisa de site ou URL", desc: "Para criar funil, site_cupula ou base_url é obrigatório.", condicao: "Criação de funil sem site nem URL", comportamento: "400 motivo=sem_site", excecoes: "Nenhuma", arquivos: ["api/admin/funis/route.ts"], criticidade: "media" },
      { id: "RN-103", nome: "Cadastro de afiliado atômico", desc: "Cria afiliado + usuário + código de divulgação na mesma transação.", condicao: "POST /api/admin/afiliados", comportamento: "Transação: INSERT afiliados + INSERT usuarios + gera código AFF-*", excecoes: "Email duplicado = 400", arquivos: ["api/admin/afiliados/route.ts"], criticidade: "alta" },
      { id: "RN-104", nome: "Remoção de afiliado protege admin", desc: "Remoção de afiliado apaga domínios, códigos, funis liberados e usuário vinculado, mas não toca o admin.", condicao: "remover:true + afiliado_id", comportamento: "DELETE cascata, mas WHERE papel = 'afiliado'", excecoes: "Se o email é de admin, o usuário admin sobrevive", arquivos: ["api/admin/afiliados/route.ts"], criticidade: "alta" },
      { id: "RN-105", nome: "Domínio registrado via MCP", desc: "Registro de domínio do sistema cria o domínio na Cúpula via MCP, registra DNS, grava no banco.", condicao: "POST /api/admin/dominios", comportamento: "Chama registrar_dominio_video ou registrar_dominio + grava em dominios_sistema", excecoes: "MCP fora = 500", arquivos: ["api/admin/dominios/route.ts"], criticidade: "alta" },
      { id: "RN-106", nome: "Pixel ID: 10-20 dígitos", desc: "Pixel ID do Meta precisa ter entre 10 e 20 dígitos numéricos.", condicao: "Salvamento de pixel", comportamento: "Regex valida. Fora = 400 motivo=pixel", excecoes: "Nenhuma", arquivos: ["api/admin/dominios/route.ts", "api/admin/pixel-produtor/route.ts"], criticidade: "media" },
      { id: "RN-107", nome: "Token cifrado em AES-256-GCM", desc: "Tokens CAPI são cifrados com AES-256-GCM antes de gravar no banco.", condicao: "Todo salvamento de pixel_token", comportamento: "cifrar() usa ENCRYPTION_KEY do env", excecoes: "Sem chave = texto salvo em claro (fallback)", arquivos: ["lib/cripto.ts"], criticidade: "alta" },
      { id: "RN-108", nome: "Liberação de funil para afiliado", desc: "Admin libera funil para afiliado em afiliado_funis com liberado=true.", condicao: "Atribuição no painel", comportamento: "INSERT ou UPDATE afiliado_funis", excecoes: "Nenhuma", arquivos: ["api/admin/checkouts/route.ts"], criticidade: "media" },
      { id: "RN-109", nome: "Código por slot atômico", desc: "Atribuição de código de afiliado por slot usa transação com tabela auxiliar afiliado_codigo_dono.", condicao: "Salvamento de código", comportamento: "Verifica unicidade, insere em afiliado_codigos + afiliado_codigo_dono", excecoes: "Código já de outro afiliado = erro", arquivos: ["lib/afiliado-codigos.ts"], criticidade: "alta" },
      { id: "RN-115", nome: "Cadastro de administrador", desc: "Admin ativo cria outro administrador com nome, e-mail único e senha mínima de 8. Afiliado continua nascendo só em Afiliados.", condicao: "POST /api/admin/usuarios sem id", comportamento: "INSERT em usuarios com papel=admin. E-mail já usado é recusado, inclusive se for de afiliado.", excecoes: "E-mail de afiliado = 409 email_afiliado. E-mail de admin = 409 duplicado.", arquivos: ["api/admin/usuarios/route.ts", "lib/usuarios-admin.ts"], criticidade: "alta" },
      { id: "RN-116", nome: "Último admin ativo protegido", desc: "Não desativa o último administrador ativo nem a própria conta de quem está logado.", condicao: "POST /api/admin/usuarios com ativo:false", comportamento: "Transação com lock. Recusa ultimo_admin ou propria_conta. Ao desativar, apaga as sessões da conta.", excecoes: "Reativar não tem esse bloqueio.", arquivos: ["api/admin/usuarios/route.ts", "lib/usuarios-admin.ts"], criticidade: "alta" },
    ],
  },
  {
    id: "afiliado",
    titulo: "Painel do Afiliado",
    icone: <Users className="size-4" />,
    regras: [
      { id: "RN-201", nome: "Desempenho por código", desc: "Comissão e vendas calculadas pelo JOIN de afiliado_codigos com vendas.", condicao: "Acesso ao painel do afiliado", comportamento: "Soma vendas approved/completed dos últimos 30 dias", excecoes: "Sem código = tudo zero", arquivos: ["lib/afiliado-desempenho.ts"], criticidade: "media" },
      { id: "RN-202", nome: "Código de divulgação AFF-*", desc: "Todo afiliado recebe um código de divulgação AFF-<id> gerado automaticamente.", condicao: "Cadastro do afiliado", comportamento: "Gerado na transação de cadastro", excecoes: "Nenhuma", arquivos: ["lib/afiliado-identidade.ts"], criticidade: "media" },
      { id: "RN-203", nome: "Domínio de afiliado com pixel obrigatório", desc: "Afiliado só registra domínio se informar pixel_id. Token é opcional.", condicao: "Registro de domínio pelo afiliado", comportamento: "Sem pixel = 400", excecoes: "Nenhuma", arquivos: ["api/afiliado/dominios/route.ts"], criticidade: "alta" },
      { id: "RN-204", nome: "Unicidade de domínio cross-tabela", desc: "Mesmo host não pode existir em dominios_sistema E afiliado_dominios.", condicao: "Registro de domínio", comportamento: "Verifica ambas tabelas antes de inserir", excecoes: "Nenhuma", arquivos: ["api/afiliado/dominios/route.ts"], criticidade: "alta" },
      { id: "RN-205", nome: "Afiliado vê só seus dados", desc: "Sessão do afiliado dá acesso apenas aos seus funis, códigos, domínios e vendas.", condicao: "Toda consulta do painel", comportamento: "WHERE afiliado_id = sessao.afiliadoId", excecoes: "Nenhuma", arquivos: ["lib/afiliado-checkouts.ts", "lib/afiliado-desempenho.ts"], criticidade: "alta" },
    ],
  },
  {
    id: "auth",
    titulo: "Autenticação e Segurança",
    icone: <Lock className="size-4" />,
    regras: [
      { id: "RN-301", nome: "Login com rate limit", desc: "5 tentativas por IP a cada 5 minutos. Excedeu = 429.", condicao: "POST /api/admin/login ou /api/afiliado/login", comportamento: "Mapa em memória conta tentativas por IP", excecoes: "Nenhuma", arquivos: ["api/admin/login/route.ts", "api/afiliado/login/route.ts"], criticidade: "alta" },
      { id: "RN-302", nome: "Sessão via cookie HTTP-only", desc: "Sessão armazenada em cookie seguro, HTTP-only, SameSite=Lax, 7 dias.", condicao: "Login bem-sucedido", comportamento: "Set-Cookie com flags de segurança", excecoes: "Nenhuma", arquivos: ["lib/auth.ts"], criticidade: "alta" },
      { id: "RN-303", nome: "Hash scrypt com salt próprio", desc: "Senhas hasheadas com scrypt + salt individual por senha.", condicao: "Cadastro e login", comportamento: "hashSenha() gera hash. conferirSenha() compara timing-safe", excecoes: "Hash corrompido retorna false, não derruba", arquivos: ["lib/hash-senha.ts"], criticidade: "alta" },
      { id: "RN-304", nome: "Sessões separadas admin/afiliado", desc: "Cookie do admin (cupula_admin) é diferente do afiliado (cupula_aff).", condicao: "Todo acesso", comportamento: "Nomes de cookie distintos, validação separada", excecoes: "Nenhuma", arquivos: ["lib/auth.ts"], criticidade: "alta" },
      { id: "RN-305", nome: "Admin semeado automaticamente", desc: "Se não existe admin, o schema cria o primeiro com credenciais do env. Os demais nascem em Administradores.", condicao: "Nenhum admin no banco + ADMIN_EMAIL/ADMIN_SENHA configurados", comportamento: "Cria admin com papel=admin. Com admin já existente, o env não cria outro.", excecoes: "Admin inativo ainda impede nova semente.", arquivos: ["lib/schema.ts"], criticidade: "media" },
      { id: "RN-306", nome: "Senha de administrador no servidor", desc: "Criar ou trocar senha de admin exige no mínimo 8 e no máximo 200 caracteres. A senha vai só como hash scrypt.", condicao: "POST /api/admin/usuarios", comportamento: "Senha curta = 400 senha. Lista e API nunca devolvem senha nem hash.", excecoes: "Na edição, senha em branco mantém a atual.", arquivos: ["lib/usuarios-admin.ts", "lib/senha.ts"], criticidade: "alta" },
    ],
  },
  {
    id: "infra",
    titulo: "Infraestrutura",
    icone: <Server className="size-4" />,
    regras: [
      { id: "RN-401", nome: "Schema idempotente", desc: "garantirSchema() cria todas as tabelas com IF NOT EXISTS, protegido por advisory lock.", condicao: "Todo request (via middleware)", comportamento: "CREATE TABLE IF NOT EXISTS para 17+ tabelas", excecoes: "Advisory lock evita race condition", arquivos: ["lib/schema.ts"], criticidade: "alta" },
      { id: "RN-402", nome: "Pool multi-host", desc: "Conexão PostgreSQL com pool, SSL optional, suporte a múltiplos hosts.", condicao: "Inicialização do app", comportamento: "Pool com max connections, SSL configurável", excecoes: "Nenhuma", arquivos: ["lib/db.ts"], criticidade: "alta" },
      { id: "RN-403", nome: "Transações atômicas", desc: "Operações críticas (cadastro, remoção, atribuição) usam transaction() com rollback automático.", condicao: "Operações multi-tabela", comportamento: "BEGIN + operações + COMMIT. Falha = ROLLBACK", excecoes: "Nenhuma", arquivos: ["lib/db.ts"], criticidade: "alta" },
      { id: "RN-404", nome: "Integração Cúpula via MCP", desc: "Registro de domínios e sites usa o MCP da Cúpula via JSON-RPC 2.0.", condicao: "Operações de domínio", comportamento: "Chamada ao servidor MCP com timeout", excecoes: "MCP fora = fallback ou erro", arquivos: ["api/admin/dominios/route.ts"], criticidade: "media" },
    ],
  },
];

const TRANSICOES_STATUS = [
  { de: "unknown", para: "pending / approved / abandoned / cancelled", regra: "RN-005", permitido: true },
  { de: "pending", para: "approved / cancelled / abandoned", regra: "RN-005", permitido: true },
  { de: "approved", para: "refunded / chargeback", regra: "RN-002, RN-003", permitido: true },
  { de: "approved", para: "pending / abandoned / unknown", regra: "RN-003", permitido: false },
  { de: "refunded", para: "(nenhum)", regra: "RN-002", permitido: false },
  { de: "chargeback", para: "(nenhum)", regra: "RN-002", permitido: false },
];

const DECISOES_PENDENTES = [
  { titulo: "Conflito sck × ref", desc: "Quando visitor_id aponta para domínio de um afiliado mas ref é de outro, o sistema loga warn. Pixel segue domínio (sck), comissão segue ref. Pode haver divergência." },
  { titulo: "Enum desconhecido da PerfectPay", desc: "Status enum novo vira unknown. A venda existe mas não dispara Purchase. Monitoramento depende de revisão manual dos logs." },
  { titulo: "Retentativa esgotada", desc: "Após 5 tentativas, capi_retentativas.resolvido=true. Não há alertas nem retry manual automatizado." },
];

/* ═══════════════════════════════════════════════════════════════
   COMPONENTES AUXILIARES
   ═══════════════════════════════════════════════════════════════ */

const CRIT_ESTADO: Record<Criticidade, EstadoSelo> = { alta: "erro", media: "aviso", baixa: "neutro" };
const CRIT_LABEL: Record<Criticidade, string> = { alta: "Alta", media: "Média", baixa: "Baixa" };

function RegraItem({ regra, aberta, toggle }: { regra: Regra; aberta: boolean; toggle: () => void }) {
  return (
    <div className="rounded-lg ring-1 ring-foreground/5">
      <button
        type="button"
        onClick={toggle}
        className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm hover:bg-muted/50 transition-colors rounded-lg"
      >
        {aberta ? <ChevronDown className="size-4 shrink-0 text-muted-foreground" /> : <ChevronRight className="size-4 shrink-0 text-muted-foreground" />}
        <span className="font-mono text-xs text-muted-foreground shrink-0">{regra.id}</span>
        <span className="font-medium flex-1 truncate">{regra.nome}</span>
        <StatusBadge estado={CRIT_ESTADO[regra.criticidade]}>{CRIT_LABEL[regra.criticidade]}</StatusBadge>
      </button>

      {aberta && (
        <div className="border-t border-border/50 px-4 py-4 space-y-4">
          <p className="text-sm text-muted-foreground leading-relaxed">{regra.desc}</p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Condição</p>
              <p className="text-sm">{regra.condicao}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Comportamento</p>
              <p className="text-sm">{regra.comportamento}</p>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Exceções</p>
            <p className="text-sm">{regra.excecoes}</p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Arquivos</p>
            <div className="flex flex-wrap gap-1.5">
              {regra.arquivos.map((a) => (
                <span key={a} className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-xs font-mono text-muted-foreground">
                  <FileCode2 className="size-3" />
                  {a}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   COMPONENTE PRINCIPAL
   ═══════════════════════════════════════════════════════════════ */

export function RegrasDeNegocio() {
  const [busca, setBusca] = useState("");
  const [critFiltro, setCritFiltro] = useState<Criticidade | "todas">("todas");
  const [abertos, setAbertos] = useState<Set<string>>(new Set());

  const totalRegras = DOMINIOS.reduce((s, d) => s + d.regras.length, 0);
  const totalAlta = DOMINIOS.reduce((s, d) => s + d.regras.filter((r) => r.criticidade === "alta").length, 0);
  const totalMedia = DOMINIOS.reduce((s, d) => s + d.regras.filter((r) => r.criticidade === "media").length, 0);
  const totalBaixa = DOMINIOS.reduce((s, d) => s + d.regras.filter((r) => r.criticidade === "baixa").length, 0);

  const toggle = (id: string) => {
    setAbertos((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandirTodos = () => {
    const todas = DOMINIOS.flatMap((d) => d.regras.map((r) => r.id));
    setAbertos(new Set(todas));
  };

  const recolherTodos = () => setAbertos(new Set());

  const filtrarRegras = (regras: Regra[]) => {
    let resultado = regras;
    if (critFiltro !== "todas") resultado = resultado.filter((r) => r.criticidade === critFiltro);
    if (busca.trim()) {
      const termo = busca.toLowerCase();
      resultado = resultado.filter(
        (r) =>
          r.id.toLowerCase().includes(termo) ||
          r.nome.toLowerCase().includes(termo) ||
          r.desc.toLowerCase().includes(termo) ||
          r.arquivos.some((a) => a.toLowerCase().includes(termo)),
      );
    }
    return resultado;
  };

  const totalFiltrado = DOMINIOS.reduce((s, d) => s + filtrarRegras(d.regras).length, 0);

  const abaItens = [
    { valor: "todos", rotulo: "Todos os domínios", contador: totalFiltrado },
    ...DOMINIOS.map((d) => ({
      valor: d.id,
      rotulo: d.titulo,
      contador: filtrarRegras(d.regras).length,
    })),
    { valor: "estados", rotulo: "Máquina de estados" },
    { valor: "pendentes", rotulo: "Decisões pendentes", contador: DECISOES_PENDENTES.length },
  ];

  return (
    <div className="space-y-6">
      {/* Métricas */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard rotulo="Total de regras" valor={totalRegras} tom="destaque" icone={<FileCode2 />} />
        <MetricCard rotulo="Criticidade alta" valor={totalAlta} tom="alerta" icone={<AlertTriangle />} />
        <MetricCard rotulo="Criticidade média" valor={totalMedia} icone={<Filter />} />
        <MetricCard rotulo="Domínios mapeados" valor={DOMINIOS.length} icone={<Shield />} />
      </div>

      {/* Filtros */}
      <Card>
        <CardContent>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Buscar por ID, nome, descrição ou arquivo..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-background pl-9 pr-3 text-sm outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Criticidade:</span>
              {(["todas", "alta", "media", "baixa"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={critFiltro === c}
                  onClick={() => setCritFiltro(c)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                    critFiltro === c
                      ? "bg-selected text-selected-foreground"
                      : "bg-muted text-muted-foreground hover:bg-muted/80",
                  )}
                >
                  {c === "todas" ? "Todas" : CRIT_LABEL[c]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button type="button" onClick={expandirTodos} className="text-xs text-primary hover:underline">
                Expandir tudo
              </button>
              <span className="text-muted-foreground">·</span>
              <button type="button" onClick={recolherTodos} className="text-xs text-primary hover:underline">
                Recolher tudo
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Conteúdo por abas */}
      <Tabs valorPadrao="todos" itens={abaItens} rotulo="Domínios de regras de negócio">
        {/* Aba: todos */}
        <TabPanel valor="todos">
          <div className="space-y-8">
            {DOMINIOS.map((d) => {
              const regras = filtrarRegras(d.regras);
              if (regras.length === 0) return null;
              return (
                <SectionCard key={d.id} titulo={d.titulo} descricao={`${regras.length} regra(s)`} acao={<span className="flex items-center gap-1.5 text-xs text-muted-foreground">{d.icone}</span>}>
                  <div className="space-y-2">
                    {regras.map((r) => (
                      <RegraItem key={r.id} regra={r} aberta={abertos.has(r.id)} toggle={() => toggle(r.id)} />
                    ))}
                  </div>
                </SectionCard>
              );
            })}
          </div>
        </TabPanel>

        {/* Aba por domínio */}
        {DOMINIOS.map((d) => (
          <TabPanel key={d.id} valor={d.id}>
            <div className="space-y-2">
              {filtrarRegras(d.regras).length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma regra encontrada com os filtros atuais.</p>
              ) : (
                filtrarRegras(d.regras).map((r) => (
                  <RegraItem key={r.id} regra={r} aberta={abertos.has(r.id)} toggle={() => toggle(r.id)} />
                ))
              )}
            </div>
          </TabPanel>
        ))}

        {/* Aba: máquina de estados */}
        <TabPanel valor="estados">
          <SectionCard titulo="Máquina de Estados — Venda" descricao="Transições possíveis e bloqueadas entre status de venda">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left">
                    <th className="pb-2 pr-4 font-semibold">De</th>
                    <th className="pb-2 pr-4 font-semibold">Para</th>
                    <th className="pb-2 pr-4 font-semibold">Regra</th>
                    <th className="pb-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {TRANSICOES_STATUS.map((t, i) => (
                    <tr key={i} className="border-b border-border/50">
                      <td className="py-2.5 pr-4 font-mono text-xs">{t.de}</td>
                      <td className="py-2.5 pr-4">{t.para}</td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-muted-foreground">{t.regra}</td>
                      <td className="py-2.5">
                        <StatusBadge estado={t.permitido ? "ok" : "erro"}>
                          {t.permitido ? "Permitido" : "Bloqueado"}
                        </StatusBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          <div className="mt-6">
            <SectionCard titulo="Prioridade de resolução — Pixel" descricao="Ordem de precedência para resolver qual pixel recebe o evento CAPI">
              <ol className="list-decimal list-inside space-y-2 text-sm">
                <li><span className="font-medium">pixel_produto</span> — Pixel configurado diretamente no produto</li>
                <li><span className="font-medium">pixel do domínio</span> — Pixel vinculado ao host que registrou a visita</li>
                <li><span className="font-medium">pixel do produtor</span> — Pixel padrão do produtor (fallback)</li>
              </ol>
            </SectionCard>
          </div>

          <div className="mt-6">
            <SectionCard titulo="Prioridade de resolução — Código do afiliado" descricao="Ordem de precedência para identificar de qual afiliado veio a venda">
              <ol className="list-decimal list-inside space-y-2 text-sm">
                <li><span className="font-medium">commission.affiliation_code (PPA*)</span> — Código direto da PerfectPay</li>
                <li><span className="font-medium">metadata.ref</span> — Parâmetro ref do checkout</li>
                <li><span className="font-medium">metadata.src / utm_source</span> — UTMs como fallback</li>
              </ol>
            </SectionCard>
          </div>

          <div className="mt-6">
            <SectionCard titulo="Prioridade de resolução — Host da venda" descricao="Ordem de precedência para determinar de qual domínio veio a conversão">
              <ol className="list-decimal list-inside space-y-2 text-sm">
                <li><span className="font-medium">visitor_id (sck)</span> — Cookie do visitante vinculado ao domínio real</li>
                <li><span className="font-medium">URL do metadata</span> — URL do checkout no payload do webhook</li>
                <li><span className="font-medium">código do afiliado</span> — Infere domínio a partir do afiliado</li>
              </ol>
            </SectionCard>
          </div>
        </TabPanel>

        {/* Aba: decisões pendentes */}
        <TabPanel valor="pendentes">
          <div className="space-y-4">
            {DECISOES_PENDENTES.map((d, i) => (
              <Card key={i}>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="size-4 text-warning" />
                    <CardTitle>{d.titulo}</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground leading-relaxed">{d.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabPanel>
      </Tabs>
    </div>
  );
}
