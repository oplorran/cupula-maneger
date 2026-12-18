import Link from "next/link";

/** 404 das páginas que ficam fora dos painéis (funil, login, raiz). */
export default function NaoEncontrado() {
  return (
    <div className="pagina-larga">
      <div className="conteudo-largo">
        <div className="cartao">
          <h1>Endereço não encontrado</h1>
          <p className="dica">
            O funil pode ter sido removido, renomeado ou o endereço foi digitado errado. Se você chegou
            aqui por um link de divulgação, peça um link novo ao afiliado.
          </p>
          <div className="acoes esp-topo-largo">
            <Link className="btn" href="/">Ir para o início</Link>
            <Link className="btn" href="/admin">Área administrativa</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
