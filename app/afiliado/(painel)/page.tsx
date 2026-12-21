import { CheckCircle2, AlertTriangle, XCircle, Globe, ArrowRight } from "lucide-react";
import { Desempenho } from "@/components/Desempenho";
import { ButtonLink, Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import { sessaoAfiliado } from "@/lib/auth";
import { checkoutsDoAfiliado } from "@/lib/afiliado-checkouts";
import { desempenhoDoAfiliado } from "@/lib/afiliado-desempenho";
import { garantirSchema } from "@/lib/schema";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Início do afiliado: resultado primeiro, caminhos depois.
 *
 * A ordem importa. Quem entra no painel quer saber se está vendendo; a resposta
 * vem antes de qualquer link, e o link sem código já aparece marcado como
 * bloqueado porque o checkout recusa a venda nesse estado.
 */
export default async function AfiliadoHome() {
  const s = await sessaoAfiliado();
  if (!s) return null;
  await garantirSchema();

  const desempenho = await desempenhoDoAfiliado(s.afiliadoId, 30);
  const { checkouts, funis } = await checkoutsDoAfiliado(s.afiliadoId, s.codigoDivulgacao);

  const semCodigo = checkouts.filter((c) => !c.codigo).length;
  const prontos = checkouts.length - semCodigo;

  const passo = funis.length === 0
    ? "sem-funil" as const
    : prontos === 0
      ? "sem-codigo" as const
      : "pronto" as const;

  const PASSO_ICONE = {
    "sem-funil": <XCircle className="size-5 text-muted-foreground" />,
    "sem-codigo": <AlertTriangle className="size-5 text-warning" />,
    "pronto": <CheckCircle2 className="size-5 text-success" />,
  };

  const PASSO_COR = {
    "sem-funil": "border-l-4 border-l-muted-foreground/30",
    "sem-codigo": "border-l-4 border-l-warning",
    "pronto": "border-l-4 border-l-success",
  };

  return (
    <>
      <PageHeader titulo="Início" descricao="Seu resultado e o que precisa de atenção" />

      <Desempenho dados={desempenho} />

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
                Você tem {checkouts.length} produto{checkouts.length > 1 ? "s" : ""} liberado
                {checkouts.length > 1 ? "s" : ""}, mas nenhum com código. Sem código o checkout recusa a venda —
                peça os códigos ao produtor.
              </p>
              <ButtonLink variante="primary" href="/afiliado/links">
                Ver links e códigos <ArrowRight className="ml-1.5 size-4" />
              </ButtonLink>
            </>
          ) : (
            <>
              <p className="m-0 mb-4 text-sm text-muted-foreground">
                {semCodigo > 0
                  ? `${prontos} link${prontos > 1 ? "s" : ""} pronto${prontos > 1 ? "s" : ""} para divulgar. ${semCodigo} produto${semCodigo > 1 ? "s" : ""} ainda sem código.`
                  : `${prontos} link${prontos > 1 ? "s" : ""} pronto${prontos > 1 ? "s" : ""} para divulgar.`}
              </p>
              <ButtonLink variante="primary" href="/afiliado/links">
                Copiar meu link <ArrowRight className="ml-1.5 size-4" />
              </ButtonLink>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center gap-3">
          <Globe className="size-5 text-muted-foreground" />
          <CardTitle>Antes de investir em tráfego</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="m-0 text-sm text-muted-foreground">
            Use um domínio próprio em{" "}
            <Link href="/afiliado/dominios" className="font-semibold underline">
              Domínios
            </Link>{" "}
            e rode o teste de checkout em{" "}
            <Link href="/afiliado/links" className="font-semibold underline">
              Links
            </Link>
            : ele confirma que a venda entra creditada para você. Link testado no domínio do produtor pode se
            comportar diferente.
          </p>
        </CardContent>
      </Card>
    </>
  );
}
