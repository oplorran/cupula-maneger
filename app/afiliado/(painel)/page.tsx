import { CheckCircle2, AlertTriangle, XCircle, Globe, ArrowRight } from "lucide-react";
import { Desempenho } from "@/components/Desempenho";
import { ButtonLink, Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import { sessaoAfiliado } from "@/lib/auth";
import { produtosDoAfiliado } from "@/lib/afiliado-produtos";
import { idiomaPadraoPainel, mesmoIdioma } from "@/lib/idioma-painel";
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

      <Card>
        <CardHeader className="flex-row items-center gap-3">
          <Globe className="size-5 text-muted-foreground" />
          <CardTitle>Antes de investir em tráfego</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="m-0 text-sm text-muted-foreground">
            Cadastre o pixel do produto em{" "}
            <Link href={`/afiliado/links?idioma=${idiomaInicio}`} className="font-semibold underline">
              Produtos
            </Link>
            . O domínio próprio é opcional: se usar, cadastre no card e aponte os nameservers no registrador.
            Depois abra{" "}
            <Link href={`/afiliado/testes?idioma=${idiomaInicio}`} className="font-semibold underline">
              Testes
            </Link>
            {" "}e rode o teste rápido e o robô. O teste não gera venda: só confere se o checkout e o pixel estão prontos.
          </p>
        </CardContent>
      </Card>
    </>
  );
}
