import { EsqueletoPainel } from "@/components/EsqueletoPainel";

/**
 * Esqueleto de carregamento do painel admin.
 *
 * Sem `loading.tsx`, toda navegação entre telas dinâmicas ficava com a tela
 * anterior congelada até o servidor responder — e como as páginas fazem várias
 * consultas, a sensação era de clique perdido e clique repetido.
 *
 * O globo fica só em Início e Vendas, nas rotas que mostram o card.
 */
export default function CarregandoAdmin() {
  return <EsqueletoPainel />;
}
