import {
  dinheiroCorrida,
  dinheiroCurto,
  percentualMeta,
} from "@/lib/corrida-calculo";
import type { PecaCorridaDados } from "@/lib/corrida-calculo";

import "./placar-corrida.css";

function tituloCorrida(rotuloMes: string): string {
  return `Corrida de ${rotuloMes}`;
}

export function PlacarCorrida({ dados }: { dados: PecaCorridaDados }) {
  const lider = dados.lider;
  const mesTitulo = dados.mes.rotuloMes;

  return (
    <article className="placar-corrida" data-slot="placar-corrida">
      <div className="placar-corrida-marca">
        {/* arte estática do post; next/image não acrescenta nada aqui */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/marca/logo-cupula-mark-dark.png" alt="A Cúpula" width={1349} height={220} />
        <p className="placar-corrida-kicker">Painel de mentorados</p>
      </div>

      <h2>{tituloCorrida(mesTitulo)}</h2>
      <p className="placar-corrida-parcial">{dados.mes.rotuloParcial}</p>

      {lider ? (
        <>
          <p className="placar-corrida-lider">{lider.nomePublico}</p>
          <p className="placar-corrida-ritmo">
            {dinheiroCorrida(lider.comissao)} líquidos · ritmo de {dinheiroCorrida(lider.ritmo)} no dia{" "}
            {dados.mes.diaDoMes}
          </p>
          <div className="placar-corrida-meta">
            <div
              className="placar-corrida-barra"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(percentualMeta(lider.comissao, dados.metaMacbook))}
              aria-label={`${Math.round(percentualMeta(lider.comissao, dados.metaMacbook))}% da meta`}
            >
              <span style={{ width: `${percentualMeta(lider.comissao, dados.metaMacbook)}%` }} />
            </div>
            <div className="placar-corrida-marcos">
              <strong>{Math.round(percentualMeta(lider.comissao, dados.metaMacbook))}% da meta</strong>
              <span>R$ 50k · Ray-Ban</span>
              <span>R$ 100k</span>
            </div>
          </div>
        </>
      ) : (
        <p className="placar-corrida-vazio">Ainda não há afiliados nesta corrida.</p>
      )}

      {dados.linhas.length > 0 ? (
        <ol className="placar-corrida-lista">
          {dados.linhas.map((linha, i) => (
            <li key={linha.afiliadoId}>
              <div className="placar-corrida-item" data-lider={i === 0 ? "true" : "false"}>
                <span className="placar-corrida-pos">{String(linha.posicao).padStart(2, "0")}</span>
                <div>
                  <div className="placar-corrida-nome">{linha.nomePublico}</div>
                  {dados.primeiroMacbookId === linha.afiliadoId ? (
                    <span className="placar-corrida-selo">MacBook garantido por {linha.nomePublico}</span>
                  ) : null}
                </div>
                <span className="placar-corrida-valor">{dinheiroCorrida(linha.comissao)}</span>
              </div>
              {dados.corteRayBan === i ? (
                <p className="placar-corrida-corte">acima desta linha leva Ray-Ban</p>
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}

      <p className="placar-corrida-total">
        {dinheiroCorrida(dados.totalComissao)}{" "}
        <span>
          de comissão pro grupo · {dados.naDisputa} na disputa
        </span>
      </p>
      <p className="placar-corrida-fonte">placar oficial · comissões líquidas · dados PerfectPay</p>

      <div className="placar-corrida-premios">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/marca/logo-cupula-mark-dark.png" alt="" width={1349} height={220} />
        <p>1º a bater {dinheiroCurto(dados.metaMacbook)} → MacBook Pro M5 + Ray-Ban Meta</p>
        <p>Todos acima de {dinheiroCurto(dados.metaRayBan)} → Ray-Ban Meta</p>
      </div>
    </article>
  );
}
