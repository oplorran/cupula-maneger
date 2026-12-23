/**
 * Recorte de idioma nas telas do painel.
 *
 * O funil publica vários idiomas, mas a operação começa em inglês. A lista
 * continua completa: a tela só mostra um idioma por vez.
 */

const ROTULOS: Record<string, string> = {
  en: "Inglês",
  pt: "Português",
  es: "Espanhol",
  fr: "Francês",
  it: "Italiano",
  de: "Alemão",
  "pt-iso": "Português (ISO)",
  "es-iso": "Espanhol (ISO)",
};

const ORDEM = ["en", "pt", "es", "fr", "it", "de", "pt-iso", "es-iso"];

export function canonIdiomaPainel(idioma: string): string {
  return String(idioma || "").trim().toLowerCase();
}

export function rotuloIdioma(idioma: string): string {
  const i = canonIdiomaPainel(idioma);
  return ROTULOS[i] || i.toUpperCase() || "Idioma";
}

export function idiomasOrdenados(idiomas: string[]): string[] {
  const unicos = Array.from(new Set(idiomas.map(canonIdiomaPainel).filter(Boolean)));
  return unicos.sort((a, b) => {
    const ia = ORDEM.indexOf(a);
    const ib = ORDEM.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
}

export function idiomaPadraoPainel(idiomas: string[]): string {
  const lista = idiomasOrdenados(idiomas);
  if (lista.includes("en")) return "en";
  return lista[0] || "en";
}

export function mesmoIdioma(a: string, b: string): boolean {
  return canonIdiomaPainel(a) === canonIdiomaPainel(b);
}
