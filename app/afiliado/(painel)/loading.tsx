/**
 * Esqueleto de carregamento do painel do afiliado.
 *
 * O painel monta links, domínios e pixels em sequência; sem `loading.tsx` o
 * afiliado em 4G encarava tela parada e costumava tocar de novo.
 */
export default function CarregandoAfiliado() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="apenas-leitor">Carregando…</span>

      <div className="titulo-pagina">
        <div>
          <div className="esqueleto" style={{ width: 200, height: 26 }} />
          <div className="esqueleto" style={{ width: 300, height: 13, marginTop: 10 }} />
        </div>
      </div>

      <div className="cartao">
        <div className="esqueleto" style={{ width: 140, height: 18 }} />
        <div className="esqueleto" style={{ height: 64, marginTop: 12 }} />
      </div>
    </div>
  );
}
