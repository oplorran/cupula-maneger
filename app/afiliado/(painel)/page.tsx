import { Desempenho } from "@/components/Desempenho";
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

  return (
    <>
      <div className="titulo-pagina">
        <div>
          <h1>Início</h1>
          <div className="sub">Seu resultado e o que precisa de atenção</div>
        </div>
      </div>

      <Desempenho dados={desempenho} />

      <div className="cartao">
        <h2>Próximo passo</h2>
        {funis.length === 0 ? (
          <p className="dica" style={{ marginBottom: 0 }}>
            Nenhum funil liberado para você ainda. O produtor precisa liberar o funil e cadastrar o código de
            cada produto; até lá não há link para divulgar.
          </p>
        ) : prontos === 0 ? (
          <>
            <p className="dica">
              Você tem {checkouts.length} produto{checkouts.length > 1 ? "s" : ""} liberado
              {checkouts.length > 1 ? "s" : ""}, mas nenhum com código. Sem código o checkout recusa a venda —
              peça os códigos ao produtor.
            </p>
            <Link className="btn ok" href="/afiliado/links">Ver links e códigos</Link>
          </>
        ) : (
          <>
            <p className="dica">
              {semCodigo > 0
                ? `${prontos} link${prontos > 1 ? "s" : ""} pronto${prontos > 1 ? "s" : ""} para divulgar. ${semCodigo} produto${semCodigo > 1 ? "s" : ""} ainda sem código.`
                : `${prontos} link${prontos > 1 ? "s" : ""} pronto${prontos > 1 ? "s" : ""} para divulgar.`}
            </p>
            <Link className="btn ok" href="/afiliado/links">Copiar meu link</Link>
          </>
        )}
      </div>

      <div className="cartao">
        <h2>Antes de investir em tráfego</h2>
        <p className="dica" style={{ marginBottom: 0 }}>
          Use um domínio próprio em <Link href="/afiliado/dominios">Domínios</Link> e rode o teste de checkout
          no fim daquela tela: ele confirma, no seu domínio, que a venda entra creditada para você. Link testado
          no domínio do produtor pode se comportar diferente.
        </p>
      </div>
    </>
  );
}
