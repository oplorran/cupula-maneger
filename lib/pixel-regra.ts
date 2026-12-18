/**
 * De quem é o pixel de um evento.
 *
 * O pixel segue o DOMINIO usado: domínio do afiliado usa o pixel dele; domínio
 * do sistema usa o do produtor; sem domínio cadastrado, é tráfego do produtor.
 *
 * O caso que já mordeu: domínio de afiliado cadastrado sem token. A escolha
 * antiga devolvia lista vazia e o evento não saía para ninguém — silêncio. Aqui
 * o domínio sem par cai no produtor, que ainda é dono do funil, em vez de sumir.
 */
export type FontePixel = "dominio" | "produtor";

export function decidirFontePixel(cenario: {
  /** O host resolvido tem pixel e token próprios. */
  temPixelDoDominio: boolean;
  /** O host é de um domínio de afiliado (mesmo sem token). */
  dominioEhDeAfiliado: boolean;
  /** Existe pixel de produtor para o funil/idioma. */
  temPixelDoProdutor: boolean;
}): FontePixel | null {
  if (cenario.temPixelDoDominio) return "dominio";
  // Domínio de afiliado sem token: herda o produtor em vez de ficar mudo.
  if (cenario.dominioEhDeAfiliado) return cenario.temPixelDoProdutor ? "produtor" : null;
  return cenario.temPixelDoProdutor ? "produtor" : null;
}
