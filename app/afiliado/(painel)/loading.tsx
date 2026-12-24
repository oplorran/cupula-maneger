import { EsqueletoPainel } from "@/components/EsqueletoPainel";

/**
 * Esqueleto de carregamento do painel do afiliado.
 *
 * O painel monta links, domínios e pixels em sequência; sem `loading.tsx` o
 * afiliado em 4G encarava tela parada e costumava tocar de novo.
 *
 * O globo fica só em Início e Vendas, nas rotas que mostram o card.
 */
export default function CarregandoAfiliado() {
  return <EsqueletoPainel />;
}
