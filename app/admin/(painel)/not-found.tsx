import Link from "next/link";

/**
 * 404 do painel admin.
 *
 * O `notFound()` de afiliado inexistente caía no 404 padrão do Next, fora do
 * layout: o admin perdia o menu e ficava sem caminho de volta.
 */
export default function NaoEncontradoAdmin() {
  return (
    <div className="cartao">
      <h1>Não encontrado</h1>
      <p className="dica">
        O registro existe? Pode ter sido removido, ou o endereço está com o identificador errado.
      </p>
      <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
        <Link className="btn ok" href="/admin/afiliados">Ver afiliados</Link>
        <Link className="btn" href="/admin/funis">Ver funis</Link>
      </div>
    </div>
  );
}
