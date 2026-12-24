/**
 * Máscara pontilhada da Terra.
 *
 * Polígonos simplificados bastam para o globo de contexto. A lista de
 * países continua sendo a fonte dos números.
 */

type Ponto = readonly [number, number];

const TERRA: Ponto[][] = [
  // América do Norte
  [[-168, 66], [-140, 70], [-95, 72], [-80, 73], [-68, 63], [-56, 52], [-67, 45], [-80, 25], [-97, 16], [-110, 23], [-117, 32], [-125, 40], [-125, 49], [-140, 60], [-168, 66]],
  // Groenlândia
  [[-73, 78], [-20, 82], [-20, 70], [-44, 60], [-68, 66], [-73, 78]],
  // América Central
  [[-92, 18], [-87, 21], [-81, 23], [-80, 9], [-83, 8], [-87, 13], [-92, 18]],
  // América do Sul
  [[-81, 12], [-70, 12], [-60, 8], [-50, 0], [-35, -5], [-35, -8], [-39, -20], [-48, -28], [-53, -34], [-68, -55], [-75, -50], [-72, -40], [-71, -18], [-77, -4], [-81, 12]],
  // Europa
  [[-10, 36], [-9, 43], [-8, 52], [5, 59], [10, 64], [25, 71], [31, 70], [28, 60], [24, 55], [28, 45], [20, 40], [12, 42], [3, 42], [-5, 36], [-10, 36]],
  // África
  [[-17, 21], [-16, 15], [-17, 12], [-8, 4], [9, 4], [10, -1], [12, -6], [12, -17], [20, -35], [28, -33], [33, -26], [40, -15], [43, -12], [51, 12], [43, 12], [32, 31], [25, 32], [10, 37], [-5, 36], [-6, 35], [-17, 21]],
  // Ásia
  [[28, 41], [36, 36], [44, 38], [48, 30], [56, 27], [60, 25], [68, 24], [73, 20], [77, 8], [80, 6], [80, 16], [88, 22], [92, 21], [98, 8], [104, 1], [109, 14], [109, 20], [120, 23], [122, 31], [128, 35], [132, 43], [142, 47], [143, 53], [160, 60], [170, 66], [180, 68], [180, 70], [140, 73], [100, 76], [70, 73], [60, 70], [44, 66], [40, 60], [32, 60], [28, 45], [28, 41]],
  // Índia
  [[68, 24], [73, 20], [77, 8], [80, 13], [80, 16], [88, 22], [80, 22], [73, 24], [68, 24]],
  // Sudeste / ilhas
  [[95, 6], [105, 2], [109, -7], [116, -8], [120, -9], [119, 1], [109, 4], [100, 6], [95, 6]],
  [[119, 6], [126, 7], [127, 14], [122, 18], [120, 14], [119, 6]],
  [[130, -2], [141, -3], [147, -6], [141, -9], [132, -8], [130, -2]],
  // Japão
  [[130, 31], [132, 34], [136, 35], [140, 36], [142, 41], [145, 43], [141, 45], [140, 38], [135, 34], [130, 31]],
  // Austrália
  [[113, -22], [114, -34], [124, -33], [129, -32], [136, -35], [140, -38], [147, -38], [150, -37], [153, -28], [153, -25], [145, -15], [142, -11], [136, -12], [129, -14], [125, -14], [114, -20], [113, -22]],
  // Nova Zelândia
  [[166, -46], [168, -47], [174, -41], [178, -38], [175, -37], [172, -41], [166, -46]],
  [[172, -41], [174, -37], [178, -38], [176, -41], [172, -41]],
  // Reino Unido / Irlanda
  [[-5, 50], [-5, 55], [-3, 58], [-1, 58], [1, 52], [1, 51], [-5, 50]],
  [[-10, 51], [-10, 55], [-6, 55], [-6, 52], [-10, 51]],
  // Madagascar
  [[43, -12], [47, -13], [50, -16], [47, -25], [43, -25], [43, -12]],
];

function dentro(lon: number, lat: number, poligono: Ponto[]): boolean {
  let ok = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const [xi, yi] = poligono[i];
    const [xj, yj] = poligono[j];
    const cruza = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 0.0) + xi;
    if (cruza) ok = !ok;
  }
  return ok;
}

export function ehTerra(lat: number, lon: number): boolean {
  const lng = lon > 180 ? lon - 360 : lon < -180 ? lon + 360 : lon;
  return TERRA.some((poligono) => dentro(lng, lat, poligono));
}

export function pontosTerra(quantidade = 2200): Array<readonly [number, number]> {
  const pontos: Array<readonly [number, number]> = [];
  const ouro = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < quantidade; i++) {
    const y = 1 - (i / (quantidade - 1)) * 2;
    const raio = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = ouro * i;
    const x = Math.cos(theta) * raio;
    const z = Math.sin(theta) * raio;
    const lat = (Math.asin(y) * 180) / Math.PI;
    const lon = (Math.atan2(z, x) * 180) / Math.PI;
    if (ehTerra(lat, lon)) pontos.push([lat, lon]);
  }
  return pontos;
}

export const PONTOS_TERRA = pontosTerra();
