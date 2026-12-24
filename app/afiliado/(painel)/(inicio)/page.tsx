import { CheckCircle2, AlertTriangle, XCircle, ArrowRight } from "lucide-react";
import { CardVendasPais } from "@/components/CardVendasPais";
import { ListaRecorte } from "@/components/FaixaRecorte";
import { Desempenho } from "@/components/Desempenho";
import { SeletorPeriodo } from "@/components/SeletorPeriodo";
import {
  ButtonLink,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CelulaIdentidade,
  EmptyState,
  PageHeader,
  StatusBadge,
} from "@/components/ui";
import { sessaoAfiliado } from "@/lib/auth";
import { produtosDoAfiliado } from "@/lib/afiliado-produtos";
import { idiomaPadraoPainel, mesmoIdioma } from "@/lib/idioma-painel";
import { desempenhoDoAfiliado } from "@/lib/afiliado-desempenho";
import { codigosDoAfiliado } from "@/lib/consulta-vendas";
import { hrefComPeriodo, lerPeriodoPagina, mensagemErroPeriodo } from "@/lib/periodo-vendas";
import { topProdutosAfiliado, ultimasVendasAfiliado } from "@/lib/recortes-periodo";
import { garantirSchema } from "@/lib/schema";
import { analiseVendasPaisAfiliado } from "@/lib/vendas-por-pais";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ROTULO_STATUS: Record<string, string> = {
  approved: "aprovada",
  paid: "paga",
  completed: "concluída",
  pending: "pendente",
  waiting_payment: "aguardando",
  refunded: "devolvida",
  chargeback: "chargeback",
  cancelled: "cancelada",
  canceled: "cancelada",
  abandoned: "abandonada",
};

function dinheiro(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function statusTom(status: string) {
  if (status === "approved" || status === "paid" || status === "completed") return "ok" as const;
  if (status === "chargeback" || status === "cancelled" || status === "canceled") return "erro" as const;
  if (status === "refunded" || status === "pending" || status === "waiting_payment") return "aviso" as const;
  return "neutro" as const;
}

export default async function AfiliadoHome({
  searchParams,
}: {
  searchParams: Promise<{ de?: string; ate?: string }>;
}) {
  const s = await sessaoAfiliado();
  if (!s) return null;
  await garantirSchema();
  const leitura = lerPeriodoPagina(await searchParams);
  const periodo = leitura.periodo;

  const desempenho = await desempenhoDoAfiliado(s.afiliadoId, periodo);
  const codigos = await codigosDoAfiliado(s.afiliadoId);
  const [analisePais, produtos, ultimas] = await Promise.all([
    analiseVendasPaisAfiliado(codigos, periodo),
    topProdutosAfiliado(codigos, periodo),
    ultimasVendasAfiliado(codigos, periodo),
  ]);
  const { cards, checkouts, funis } = await produtosDoAfiliado(s.afiliadoId, s.codigoDivulgacao);
  const idiomaInicio = idiomaPadraoPainel([
    ...cards.map((c) => c.idioma),
    ...checkouts.map((c) => c.idioma),
    ...funis.flatMap((f) => f.idiomas),
  ]);
  const cardsInicio = cards.filter((c) => mesmoIdioma(c.idioma, idiomaInicio));
  const checkoutsInicio = checkouts.filter((c) => mesmoIdioma(c.idioma, idiomaInicio));
  const semPixel = cardsInicio.filter((c) => c.productCodes.length > 0 && !(c.pixelId && c.tokenSalvo)).length;

  const semCodigo = checkoutsInicio.filter((c) => !c.codigo).length;
  const prontos = checkoutsInicio.length - semCodigo;

  const passo = funis.length === 0
    ? "sem-funil" as const
    : prontos === 0
      ? "sem-codigo" as const
      : semPixel > 0
        ? "sem-pixel" as const
        : "pronto" as const;

  const PASSO_ICONE = {
    "sem-funil": <XCircle className="size-5 text-muted-foreground" />,
    "sem-codigo": <AlertTriangle className="size-5 text-warning" />,
    "sem-pixel": <AlertTriangle className="size-5 text-warning" />,
    "pronto": <CheckCircle2 className="size-5 text-success" />,
  };

  const PASSO_COR = {
    "sem-funil": "border-l-4 border-l-muted-foreground/30",
    "sem-codigo": "border-l-4 border-l-warning",
    "sem-pixel": "border-l-4 border-l-warning",
    "pronto": "border-l-4 border-l-success",
  };

  return (
    <>
      <PageHeader
        titulo="Início"
        descricao="Seu resultado e o que precisa de atenção"
      />

      <SeletorPeriodo
        key={`${periodo.de}-${periodo.ate}-${leitura.erro || ""}`}
        periodo={periodo}
        erro={mensagemErroPeriodo(leitura.erro)}
      />

      <CardVendasPais
        analise={analisePais}
        periodoRotulo={periodo.rotulo}
        semCodigo={!codigos.length}
      />

      <Desempenho
        dados={desempenho}
        hrefVendas={hrefComPeriodo("/afiliado/vendas", periodo)}
        periodoRotulo={periodo.rotulo}
        umDia={periodo.dias === 1}
      />

      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent>
            <ListaRecorte titulo="Produtos que mais renderam comissão" fatias={produtos} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Últimas vendas</CardTitle>
            <p className="m-0 text-sm text-muted-foreground">{periodo.rotulo}</p>
          </CardHeader>
          <CardContent>
            {ultimas.length === 0 ? (
              <EmptyState
                titulo="Nenhuma venda neste período"
                descricao="As compras atribuídas aos seus códigos aparecem aqui."
              />
            ) : (
              <ul className="m-0 grid list-none p-0">
                {ultimas.map((v) => (
                  <li
                    key={v.pedido}
                    className="flex items-center justify-between gap-3 border-b border-border py-2.5 last:border-0"
                  >
                    <CelulaIdentidade principal={v.nome || v.email || v.pedido} secundaria={v.produto || v.email} />
                    <div className="grid shrink-0 justify-items-end gap-1">
                      <span className="text-sm font-medium tabular-nums">{dinheiro(Number(v.valor || 0))}</span>
                      <StatusBadge estado={statusTom(v.status)}>
                        {ROTULO_STATUS[v.status] || v.status}
                      </StatusBadge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className={`mb-4 ${PASSO_COR[passo]}`}>
        <CardHeader className="flex-row items-center gap-3">
          {PASSO_ICONE[passo]}
          <CardTitle>Próximo passo</CardTitle>
        </CardHeader>
        <CardContent>
          {passo === "sem-funil" ? (
            <p className="m-0 text-sm text-muted-foreground">
              Nenhum funil liberado para você ainda. O produtor precisa liberar o funil e cadastrar o código de
              cada produto; até lá não há link para divulgar.
            </p>
          ) : passo === "sem-codigo" ? (
            <>
              <p className="m-0 mb-4 text-sm text-muted-foreground">
                Você tem {checkoutsInicio.length} produto{checkoutsInicio.length > 1 ? "s" : ""} liberado
                {checkoutsInicio.length > 1 ? "s" : ""}, mas nenhum com código. Sem código o checkout recusa a venda —
                peça os códigos ao produtor.
              </p>
              <ButtonLink variante="primary" href={`/afiliado/links?idioma=${idiomaInicio}`}>
                Ver produtos e códigos <ArrowRight className="ml-1.5 size-4" />
              </ButtonLink>
            </>
          ) : passo === "sem-pixel" ? (
            <>
              <p className="m-0 mb-4 text-sm text-muted-foreground">
                {semPixel} produto{semPixel > 1 ? "s" : ""} ainda sem pixel e token. Sem isso, a visita na URL padrão do
                produtor não dispara o seu pixel.
              </p>
              <ButtonLink variante="primary" href={`/afiliado/links?idioma=${idiomaInicio}`}>
                Cadastrar pixel do produto <ArrowRight className="ml-1.5 size-4" />
              </ButtonLink>
            </>
          ) : (
            <>
              <p className="m-0 mb-4 text-sm text-muted-foreground">
                {semCodigo > 0
                  ? `${prontos} checkout${prontos > 1 ? "s" : ""} com código. ${semCodigo} ainda sem código.`
                  : `${cardsInicio.length} produto${cardsInicio.length > 1 ? "s" : ""} pronto${cardsInicio.length > 1 ? "s" : ""} para divulgar.`}
                {" "}O domínio próprio é opcional.
              </p>
              <ButtonLink variante="primary" href={`/afiliado/links?idioma=${idiomaInicio}`}>
                Copiar link de entrada <ArrowRight className="ml-1.5 size-4" />
              </ButtonLink>
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
}
