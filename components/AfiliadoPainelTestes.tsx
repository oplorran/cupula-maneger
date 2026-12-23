"use client";

import { useSearchParams } from "next/navigation";

import { TesteCheckout } from "@/components/AfiliadoDominios";
import { RoboTeste } from "@/components/RoboTeste";
import { Alert, ButtonLink, Card, CardContent, EmptyState } from "@/components/ui";

type Checkout = {
  funil: string;
  idioma: string;
  produto: string;
};

type Funil = { id: string; nome: string; base_url: string; idiomas: string[] };

export function AfiliadoPainelTestes({
  codigo,
  checkouts,
  funis,
}: {
  codigo: string;
  checkouts: Checkout[];
  funis: Funil[];
}) {
  const params = useSearchParams();
  const idiomaInicial = String(params.get("idioma") || "").trim().toLowerCase();

  if (!funis.length) {
    return (
      <Card>
        <EmptyState
          variante="pagina"
          titulo="Nenhum funil liberado"
          descricao="O produtor precisa liberar o funil e cadastrar o código de cada produto. Sem isso não há o que testar."
        />
      </Card>
    );
  }

  return (
    <>
      <Alert tom="info" papel="note" titulo="O teste não é uma venda" className="mb-4">
        Nenhum teste cobra, gera pedido ou confirma comissão. Eles só conferem se o checkout e o pixel estão prontos
        para o tráfego.
      </Alert>

      <Card className="mb-4">
        <CardContent className="grid gap-3">
          <p className="m-0 text-sm">
            <b>Teste rápido:</b> consulta o checkout e o pixel do produto. Não abre o funil. Use primeiro, para ver se
            o código e o pixel resolvem.
          </p>
          <p className="m-0 text-sm">
            <b>Robô de teste:</b> abre o funil de verdade, vai até o checkout e confere código, pixel e CAPI. Pare no
            pagamento: o robô não conclui a compra.
          </p>
          <p className="m-0 text-sm text-muted-foreground">
            Se o resultado falhar, corrija o pixel em Produtos e rode de novo. Código e checkout vêm do produtor.
            Sem pixel do produto, a página usa o pixel do domínio ativo; sem domínio, usa o pixel do produtor.
          </p>
        </CardContent>
      </Card>

      <TesteCheckout
        funis={funis.map((f) => ({ id: f.id, nome: f.nome, base_url: f.base_url }))}
        produtos={checkouts.map((c) => ({ funil: c.funil, idioma: c.idioma, produto: c.produto }))}
        codigo={codigo}
        idiomaInicial={idiomaInicial}
      />

      <RoboTeste
        funis={funis.map((f) => ({ id: f.id, nome: f.nome, base_url: f.base_url, idiomas: f.idiomas }))}
        codigo={codigo}
      />

      <div className="flex flex-wrap items-center gap-2">
        <p className="m-0 text-sm text-muted-foreground">Precisa copiar o link ou cadastrar o pixel?</p>
        <ButtonLink variante="secondary" tamanho="sm" href="/afiliado/links">
          Ir para Produtos
        </ButtonLink>
      </div>
    </>
  );
}
