import { notFound } from "next/navigation";
import { ButtonLink, Card, EmptyState, Mono, PageHeader, Table, TableWrap, TBody, Td, Th, THead, Tr } from "@/components/ui";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Página personalizada de cada funil na Cúpula (CS-007).
 * Mostra os dados do funil, o contrato do protocolo de integração e os
 * checkouts cadastrados (lidos do banco).
 *
 * Vive fora do painel: usa `.pagina-larga` como moldura, que é layout de página
 * pública e não de login.
 */
export default async function FunilPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await garantirSchema();
  const funilId = String(id || "").trim().toLowerCase();
  const rows = await sql<{ id: string; nome: string; projeto: string; site_cupula: string | null; base_url: string; ativo: boolean }>(
    `SELECT id, nome, projeto, site_cupula, base_url, ativo FROM funis WHERE id = $1 LIMIT 1`,
    [funilId],
  );
  if (!rows[0]) notFound();
  const f = rows[0];
  const checkouts = await sql<{ idioma: string; produto: string; link: string }>(
    `SELECT idioma, produto, link FROM checkout_links WHERE funil = $1 ORDER BY idioma, produto`,
    [funilId],
  );

  const rotas = [
    { verbo: "GET", rota: `/api/checkout/gateway?funil=${f.id}&idioma=..&slot=..&aff=..`, o: "checkout da página, com o código do afiliado aplicado" },
    { verbo: "GET", rota: "/api/pixel?host=..", o: "pixel do domínio (o token fica só no servidor)" },
    { verbo: "POST", rota: "/api/capi/event", o: "envia eventos para a Meta (CAPI)" },
    { verbo: "POST", rota: "/api/leads", o: "lead do visitante" },
    { verbo: "POST", rota: "/api/track", o: "jornada do visitante" },
    { verbo: "POST", rota: "/api/webhooks/perfectpay", o: "compra aprovada dispara Purchase na CAPI" },
  ];

  return (
    <div className="pagina-larga">
      <div className="conteudo-largo">
        <PageHeader titulo={f.nome} descricao="Funil integrado à Cúpula Manager" meta={<Mono>{f.id}</Mono>} />

        <Card className="mb-4">
          <h2 className="mb-2 text-base font-semibold">Dados do funil</h2>
          <ul className="m-0 list-none p-0">
            <li className="border-b border-border py-2 last:border-0">
              <strong>Projeto:</strong> {f.projeto || "-"}
            </li>
            <li className="border-b border-border py-2 last:border-0">
              <strong>Site na Cúpula:</strong> {f.site_cupula || "-"}
            </li>
            <li className="border-b border-border py-2 last:border-0">
              <strong>URL base:</strong> <Mono>{f.base_url || "-"}</Mono>
            </li>
            <li className="py-2">
              <strong>Situação:</strong> {f.ativo ? "ativo" : "inativo"}
            </li>
          </ul>
        </Card>

        <Card className="mb-4">
          <h2 className="mb-2 text-base font-semibold">Protocolo de integração (modelo padrão)</h2>
          <ul className="m-0 list-none p-0">
            {rotas.map((r) => (
              <li key={r.rota} className="border-b border-border py-2 last:border-0">
                <Mono>{`${r.verbo} ${r.rota}`}</Mono> — {r.o}
              </li>
            ))}
          </ul>
        </Card>

        <Card className="mb-4">
          <h2 className="mb-2 text-base font-semibold">Checkouts cadastrados ({checkouts.length})</h2>
          {checkouts.length === 0 ? (
            <EmptyState titulo="Nenhum checkout" descricao="Este funil ainda não tem produto cadastrado com código." />
          ) : (
            <TableWrap>
              <Table>
                <THead>
                  <Tr>
                    <Th>Idioma</Th>
                    <Th>Produto</Th>
                    <Th>Link</Th>
                  </Tr>
                </THead>
                <TBody>
                  {checkouts.map((c) => (
                    <Tr key={`${c.idioma}|${c.produto}`}>
                      <Td>{c.idioma}</Td>
                      <Td>{c.produto}</Td>
                      <Td className="break-all">
                        <Mono>{c.link || "-"}</Mono>
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </TableWrap>
          )}
        </Card>

        <div className="text-center">
          <ButtonLink href="/admin" variante="secondary">
            Área administrativa
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
