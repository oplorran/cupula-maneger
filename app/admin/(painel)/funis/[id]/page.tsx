import { notFound } from "next/navigation";
import { FunilProdutos } from "@/components/AdminForms";
import { RoboTeste } from "@/components/RoboTeste";
import { Breadcrumb, ButtonLink, Mono, PageHeader, StatusBadge } from "@/components/ui";
import { listarCheckoutLinks } from "@/lib/checkout-mapa";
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

  return (
    <>
      <Breadcrumb
        itens={[
          { rotulo: "Início", href: "/admin" },
          { rotulo: "Funis", href: "/admin/funis" },
          { rotulo: funil.nome },
        ]}
        className="mb-3"
      />
      <PageHeader
        titulo={funil.nome}
        meta={
          <>
            <Mono>{funil.id}</Mono>
            <span>· idiomas {funil.idiomas || "en"} ·</span>
            <StatusBadge estado={funil.ativo ? "ok" : "erro"}>{funil.ativo ? "ativo" : "desligado"}</StatusBadge>
          </>
        }
        acao={
          <ButtonLink href="/admin/funis" variante="secondary">
            Voltar
          </ButtonLink>
        }
      />

      <FunilProdutos
        funilId={funil.id}
        idiomas={(funil.idiomas || "en").split(",").map((i) => i.trim()).filter(Boolean)}
        produtos={links.map((l) => ({
          idioma: l.idioma,
          produto: l.produto,
          link: l.link,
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
