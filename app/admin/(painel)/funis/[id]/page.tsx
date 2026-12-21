import { notFound } from "next/navigation";
import { FunilPaginas, FunilProdutos } from "@/components/AdminForms";
import { RoboTeste } from "@/components/RoboTeste";
import { ButtonLink, Mono, PageHeader, StatusBadge } from "@/components/ui";
import { RotuloTrilha } from "@/components/ui/rotulo-trilha";
import { useRotuloTrilha } from "@/components/ui/trilha-contexto";
import { listarCheckoutLinks } from "@/lib/checkout-mapa";
import { listarPaginas } from "@/lib/pagina-mapa";
import { sessaoAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Produtos (checkouts) de UM funil.
 *
 * Antes o checkout era digitado numa tela separada, com o nome do funil como
 * texto livre: dava para errar o id e o funil ficar sem produto sem ninguém
 * notar. Aqui o funil é o contexto e o produto é uma linha dele.
 */
export default async function AdminFunilPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await sessaoAdmin())) return null;
  await garantirSchema();
  const id = String((await params).id || "").toLowerCase();
  const f = await sql<{ id: string; nome: string; ativo: boolean; idiomas: string; base_url: string }>(
    `SELECT id, nome, ativo, idiomas, base_url FROM funis WHERE id = $1 LIMIT 1`,
    [id],
  );
  if (!f[0]) notFound();

  const funil = f[0];
  const links = await listarCheckoutLinks(id);
  const paginas = await listarPaginas(id);

  return <ConteudoFunil funil={funil} links={links} paginas={paginas} />;
}

/** separado porque o corpo usa componente client de trilha */
function ConteudoFunil({
  funil,
  links,
  paginas,
}: {
  funil: { id: string; nome: string; ativo: boolean; idiomas: string; base_url: string };
  links: Awaited<ReturnType<typeof listarCheckoutLinks>>;
  paginas: Awaited<ReturnType<typeof listarPaginas>>;
}) {
  return (
    <>
      <RotuloTrilha rotulo={funil.nome} />
      <PageHeader
        titulo={funil.nome}
        descricao="Cadastre as páginas do funil e, em cada uma, os checkouts."
        meta={
          <>
            <Mono>{funil.id}</Mono>
            <span>· idiomas {funil.idiomas || "en"} ·</span>
            <StatusBadge estado={funil.ativo ? "ok" : "neutro"}>{funil.ativo ? "ativo" : "desligado"}</StatusBadge>
          </>
        }
        acao={
          <ButtonLink href="/admin/funis" variante="secondary">
            Voltar
          </ButtonLink>
        }
      />

      <FunilPaginas
        funilId={funil.id}
        paginas={paginas.map((p) => ({
          caminho: p.caminho,
          nome: p.nome,
          ordem: p.ordem,
          checkouts: p.checkouts,
        }))}
      />

      <FunilProdutos
        funilId={funil.id}
        idiomas={(funil.idiomas || "en").split(",").map((i) => i.trim()).filter(Boolean)}
        paginas={paginas.map((p) => ({
          caminho: p.caminho,
          nome: p.nome,
          ordem: p.ordem,
          checkouts: p.checkouts,
        }))}
        produtos={links.map((l) => ({
          idioma: l.idioma,
          produto: l.produto,
          pagina: l.pagina,
          link: l.link,
          product_code: l.product_code,
          plataforma: l.plataforma,
          parametro: l.parametro,
        }))}
      />

      <RoboTeste
        admin
        funis={[{ id: funil.id, nome: funil.nome, base_url: funil.base_url, idiomas: (funil.idiomas || "en").split(",").map((i) => i.trim()).filter(Boolean) }]}
      />
    </>
  );
}
