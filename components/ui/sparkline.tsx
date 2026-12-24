/**
 * Série temporal mínima em SVG.
 *
 * Sem biblioteca de gráfico: a necessidade é uma faixa de 14 dias dentro de um
 * card, e um `<svg>` de 40 linhas resolve com custo zero e sem JS no cliente.
 *
 * O desenho é decorativo (`aria-hidden`) porque o número que ele ilustra já
 * está no texto ao lado; um leitor de tela não ganha nada com "gráfico".
 */
export interface SerieSparklineProps {
  /** valores na ordem cronológica; o eixo Y é normalizado pelo máximo */
  valores: number[];
  className?: string;
}

export function SerieSparkline({ valores, className }: SerieSparklineProps) {
  if (valores.length < 2) return null;

  const largura = 100;
  const altura = 32;
  const maximo = Math.max(...valores, 1);
  const passo = largura / (valores.length - 1);

  const pontos = valores.map((valor, i) => {
    const x = i * passo;
    // inverte o eixo: 0 no topo do SVG, então o maior valor fica em y=2
    const y = altura - 2 - (valor / maximo) * (altura - 4);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });

  const linha = `M${pontos.join(" L")}`;
  const area = `${linha} L${largura},${altura} L0,${altura} Z`;

  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${largura} ${altura}`}
      preserveAspectRatio="none"
      className={className}
      width="100%"
      height="40"
      data-slot="sparkline"
    >
      <defs>
        <linearGradient id="sparkline-baixo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#sparkline-baixo)" />
      <path
        d={linha}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
