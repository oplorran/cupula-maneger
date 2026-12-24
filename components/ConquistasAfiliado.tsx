import { ButtonLink, EmptyState, SectionCard } from "@/components/ui";
import { CartaoConquista } from "@/components/CartaoConquista";
import type { PainelConquistasAfiliado } from "@/lib/conquistas";

export function ConquistasAfiliado({ painel }: { painel: PainelConquistasAfiliado }) {
  const vazioCatalogo = painel.cumpridas.length === 0 && painel.proximas.length === 0;

  if (!painel.temCodigo) {
    return (
      <EmptyState
        variante="pagina"
        titulo="Nenhum código cadastrado"
        descricao="Sem código de checkout as vendas não entram no progresso. Peça o cadastro dos códigos e volte aqui."
        acao={<ButtonLink href="/afiliado/links">Ver produtos</ButtonLink>}
      />
    );
  }

  if (vazioCatalogo) {
    return (
      <EmptyState
        variante="pagina"
        titulo="Ainda não há conquistas"
        descricao="Quando houver marcos ou desafios para os seus funis, o progresso aparece nesta página."
      />
    );
  }

  return (
    <div className="grid gap-4">
      <SectionCard titulo="Próximos" descricao="Os itens ainda não cumpridos, do mais perto para o mais longe.">
        {painel.proximas.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {painel.proximas.map((item) => (
              <CartaoConquista key={`${item.tipo}-${item.id}`} item={item} />
            ))}
          </div>
        ) : (
          <EmptyState
            titulo="Nada pendente"
            descricao="Você já cumpriu os marcos e os desafios desta janela."
          />
        )}
      </SectionCard>

      <SectionCard titulo="Cumpridos" descricao="Marcos vitalícios e desafios da janela atual.">
        {painel.cumpridas.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {painel.cumpridas.map((item) => (
              <CartaoConquista key={`${item.tipo}-${item.id}`} item={item} />
            ))}
          </div>
        ) : (
          <EmptyState
            titulo="Nenhuma conquista cumprida ainda"
            descricao="Os próximos acima mostram o que está mais perto. A comissão das vendas pagas avança o progresso."
          />
        )}
      </SectionCard>
    </div>
  );
}
