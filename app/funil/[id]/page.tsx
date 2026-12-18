import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { garantirSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Página personalizada de cada funil na Cúpula (CS-007).
 * Mostra os dados do funil, o contrato do protocolo de integração e os
 * checkouts cadastrados (lidos do banco).
 */
export default async function FunilPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await garantirSchema();
  const funilId = String(id || "").trim().toLowerCase();
  const rows = await sql<{ id: string; nome: string; projeto: string; site_cupula: string | null; base_url: string; ativo: boolean }>(
    `SELECT id, nome, projeto, site_cupula, base_url, ativo FROM funis WHERE id = $1 LIMIT 1`,
    [funilId],
  );
  if (!rows[0]) notFound();
  const f = rows[0];
  const checkouts = await sql<{ idioma: string; produto: string; link: string }>(
    `SELECT idioma, produto, link FROM checkout_links WHERE funil = $1 ORDER BY idioma, produto`,
    [funilId],
  );

  return (
    // Página de funil vive fora do painel (o funil acessa direto). Usava
    // `.login-box` como moldura, que é layout de login — daí a gambiarra de
    // `alignItems`/`paddingTop` inline.
    <div className="pagina-larga">
      <div className="conteudo-largo">
        <div className="titulo-pagina">
          <div>
            <h1>{f.nome}</h1>
            <div className="sub">Funil integrado à Cúpula Manager · <span className="mono">{f.id}</span></div>
          </div>
        </div>

        <div className="cartao">
          <h2>Dados do funil</h2>
          <ul className="lista-limpa">
            <li><strong>Projeto:</strong> {f.projeto || "-"}</li>
            <li><strong>Site na Cúpula:</strong> {f.site_cupula || "-"}</li>
            <li><strong>URL base:</strong> <span className="mono">{f.base_url || "-"}</span></li>
            <li><strong>Situação:</strong> {f.ativo ? "ativo" : "inativo"}</li>
          </ul>
        </div>

        <div className="cartao">
          <h2>Protocolo de integração (modelo padrão)</h2>
          <ul className="lista-limpa">
            <li><span className="mono">GET /api/checkout/gateway?funil={f.id}&amp;idioma=..&amp;slot=..&amp;aff=..</span> — checkout da página, com o código do afiliado aplicado</li>
            <li><span className="mono">GET /api/pixel?host=..</span> — pixel do domínio (o token fica só no servidor)</li>
            <li><span className="mono">POST /api/capi/event</span> — envia eventos para a Meta (CAPI)</li>
            <li><span className="mono">POST /api/leads</span> · <span className="mono">POST /api/track</span> — lead e jornada do visitante</li>
            <li><span className="mono">POST /api/webhooks/perfectpay</span> — compra aprovada dispara Purchase na CAPI</li>
          </ul>
        </div>

        <div className="cartao">
          <h2>Checkouts cadastrados ({checkouts.length})</h2>
          <div className="tabela-wrap">
            <table className="tabela">
              <thead>
                <tr><th>Idioma</th><th>Produto</th><th>Link</th></tr>
              </thead>
              <tbody>
                {checkouts.length === 0 ? (
                  <tr><td colSpan={3} className="vazio">Nenhum checkout cadastrado para este funil.</td></tr>
                ) : checkouts.map((c) => (
                  <tr key={`${c.idioma}|${c.produto}`}>
                    <td>{c.idioma}</td>
                    <td>{c.produto}</td>
                    <td className="mono quebra">{c.link || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div style={{ textAlign: "center" }}>
          <a className="btn" href="/admin">Área administrativa</a>
        </div>
      </div>
    </div>
  );
}
