import { notFound } from "next/navigation";
import {
  ButtonLink,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Mono,
  PageHeader,
  StatusBadge,
  Table,
  TableWrap,
  TBody,
  Td,
  Th,
  THead,
  Tr,
} from "@/components/ui";
import { redirect } from "next/navigation";

import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { listarPaginas } from "@/lib/pagina-mapa";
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
  if (!(await sessaoAdmin())) redirect("/admin/login");
  const { id } = await params;
  await garantirSchema();
  const funilId = String(id || "").trim().toLowerCase();
  const rows = await sql<{ id: string; nome: string; projeto: string; site_cupula: string | null; base_url: string; ativo: boolean }>(
    `SELECT id, nome, projeto, site_cupula, base_url, ativo FROM funis WHERE id = $1 LIMIT 1`,
    [funilId],
  );
  if (!rows[0]) notFound();
  const f = rows[0];
  const paginas = await listarPaginas(funilId);
  const checkouts = await sql<{ idioma: string; produto: string; pagina: string; link: string }>(
    `SELECT idioma, produto, pagina, link FROM checkout_links WHERE funil = $1 ORDER BY idioma, pagina, produto`,
    [funilId],
  );
  const publicados = checkouts.filter((c) => String(c.link || "").trim()).length;
  const vazios = checkouts.length - publicados;

  const rotas = [
    { verbo: "GET", rota: `/api/checkout/pagina?funil=${f.id}&idioma=..&pagina=..&aff=..`, o: "todos os checkouts daquela página" },
    { verbo: "GET", rota: `/api/checkout/gateway?funil=${f.id}&idioma=..&slot=..&pagina=..&aff=..`, o: "um checkout da página, com o código do afiliado aplicado" },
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
          <CardHeader>
            <CardTitle>Dados do funil</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="m-0 grid gap-3 text-sm">
              <div className="flex items-baseline gap-3 border-b border-border pb-3">
                <dt className="w-40 shrink-0 text-muted-foreground">Projeto</dt>
                <dd className="m-0">{f.projeto || "-"}</dd>
              </div>
              <div className="flex items-baseline gap-3 border-b border-border pb-3">
                <dt className="w-40 shrink-0 text-muted-foreground">Site na Cúpula</dt>
                <dd className="m-0">{f.site_cupula || "-"}</dd>
              </div>
              <div className="flex items-baseline gap-3 border-b border-border pb-3">
                <dt className="w-40 shrink-0 text-muted-foreground">URL base</dt>
                <dd className="m-0 break-all"><Mono>{f.base_url || "-"}</Mono></dd>
              </div>
              <div className="flex items-baseline gap-3">
                <dt className="w-40 shrink-0 text-muted-foreground">Situação</dt>
                <dd className="m-0">
                  <StatusBadge estado={f.ativo ? "ok" : "neutro"}>{f.ativo ? "ativo" : "inativo"}</StatusBadge>
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card className="mb-4">
          <CardHeader>
            <CardTitle>Protocolo de integração</CardTitle>
            <p className="m-0 text-sm text-muted-foreground">Modelo padrão que todo funil da Cúpula segue.</p>
          </CardHeader>
          <CardContent>
            <ul className="m-0 list-none p-0">
              {rotas.map((r) => (
                <li key={r.rota} className="flex flex-wrap items-baseline gap-2 border-b border-border py-2 last:border-0">
                  <Mono>{`${r.verbo} ${r.rota}`}</Mono>
                  <span className="text-sm text-muted-foreground">{r.o}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="mb-4">
          <CardHeader>
            <CardTitle>Páginas cadastradas</CardTitle>
            <p className="m-0 text-sm text-muted-foreground">{paginas.length} página(s) de venda. O HTML declara o mesmo caminho em data-pagina.</p>
          </CardHeader>
          {paginas.length === 0 ? (
            <CardContent>
              <EmptyState titulo="Nenhuma página" descricao="Este funil ainda não tem página de venda cadastrada." />
            </CardContent>
          ) : (
            <TableWrap>
              <Table>
                <THead>
                  <Tr>
                    <Th>Nome</Th>
                    <Th>Caminho</Th>
                    <Th>Checkouts</Th>
                  </Tr>
                </THead>
                <TBody>
                  {paginas.map((p) => (
                    <Tr key={p.caminho}>
                      <Td>{p.nome}</Td>
                      <Td><Mono>{p.caminho}</Mono></Td>
                      <Td>{p.checkouts}</Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </TableWrap>
          )}
        </Card>

        <Card className="mb-4">
          <CardHeader>
            <CardTitle>Checkouts cadastrados</CardTitle>
            <p className="m-0 text-sm text-muted-foreground">
              {publicados} produto(s) com link publicado.
              {vazios > 0 ? ` ${vazios} com checkout vazio.` : ""}
            </p>
          </CardHeader>
          {checkouts.length === 0 ? (
            <CardContent>
              <EmptyState titulo="Nenhum checkout" descricao="Este funil ainda não tem produto cadastrado com código." />
            </CardContent>
          ) : (
            <TableWrap>
              <Table>
                <THead>
                  <Tr>
                    <Th>Idioma</Th>
                    <Th>Página</Th>
                    <Th>Produto</Th>
                    <Th>Link</Th>
                  </Tr>
                </THead>
                <TBody>
                  {checkouts.map((c) => (
                    <Tr key={`${c.idioma}|${c.produto}`}>
                      <Td>{c.idioma}</Td>
                      <Td>{c.pagina || "-"}</Td>
                      <Td>{c.produto}</Td>
                      <Td className="break-all">
                        {String(c.link || "").trim() ? (
                          <Mono>{c.link}</Mono>
                        ) : (
                          <StatusBadge estado="aviso" detalhe="Este slot não tem URL de checkout. A página não abre pagamento.">
                            Checkout vazio
                          </StatusBadge>
                        )}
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
