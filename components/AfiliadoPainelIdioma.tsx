"use client";

import { useSearchParams } from "next/navigation";

import { AfiliadoProdutos, type CardProduto } from "@/components/AfiliadoProdutos";
import { ButtonLink, Card, CardContent } from "@/components/ui";

type Funil = { id: string; nome: string; base_url: string; idiomas: string[] };

export function AfiliadoPainelIdioma({
  codigo,
  cards,
  funis,
}: {
  codigo: string;
  cards: CardProduto[];
  funis: Funil[];
}) {
  const params = useSearchParams();
  const idiomaInicial = String(params.get("idioma") || "").trim().toLowerCase();

  return (
    <>
      <AfiliadoProdutos
        codigo={codigo}
        cards={cards}
        funisLiberados={funis.length}
        idiomaInicial={idiomaInicial}
      />

      {funis.length ? (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 text-sm text-muted-foreground">
              Depois de copiar o link, confira o checkout e o pixel em Testes. O teste não gera venda.
            </p>
            <ButtonLink variante="secondary" href={`/afiliado/testes${idiomaInicial ? `?idioma=${encodeURIComponent(idiomaInicial)}` : ""}`}>
              Abrir Testes
            </ButtonLink>
          </CardContent>
        </Card>
      ) : null}
    </>
  );
}
