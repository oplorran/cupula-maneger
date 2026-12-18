/**
 * Esqueleto de carregamento do painel admin.
 *
 * Sem `loading.tsx`, toda navegação entre telas dinâmicas ficava com a tela
 * anterior congelada até o servidor responder — e como as páginas fazem várias
 * consultas, a sensação era de clique perdido e clique repetido.
 *
 * Blocos cinza na forma do conteúdo real (cabeçalho, cartão, tabela) para o
 * layout não pular quando o dado chega.
 */
export default function CarregandoAdmin() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="apenas-leitor">Carregando…</span>

      <div className="titulo-pagina">
        <div>
          <div className="esqueleto" style={{ width: 220, height: 26 }} />
          <div className="esqueleto" style={{ width: 320, height: 13, marginTop: 10 }} />
        </div>
      </div>

      <div className="cartao">
        <div className="esqueleto" style={{ width: 180, height: 18 }} />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="esqueleto" style={{ height: 38, marginTop: 12 }} />
        ))}
      </div>
    </div>
  );
}
