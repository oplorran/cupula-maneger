// Le estilos computados de pontos-chave nos dois temas, via CDP Runtime.evaluate.
const alvos = {
  body: "getComputedStyle(document.body)",
  h1: "getComputedStyle(document.querySelector('h1'))",
  cartao: "getComputedStyle(document.querySelector('.cartao'))",
  th: "getComputedStyle(document.querySelector('table.tabela th'))",
  selo_ok: "(() => { const s = document.querySelector('.selo.ok'); return s ? getComputedStyle(s) : null })()",
  menu_ativo: "getComputedStyle(document.querySelector('.menu-item.ativo'))",
  sidebar: "getComputedStyle(document.querySelector('.sidebar'))",
  focus: "(() => { const a = document.querySelector('.menu-item'); a.focus(); const s = getComputedStyle(a); return s })()",
};
const props = ["backgroundColor", "color", "borderTopColor", "fontFamily", "fontSize", "outlineColor"];
const expr = `(() => {
  const out = {};
  const alvos = ${JSON.stringify(alvos)};
  const props = ${JSON.stringify(props)};
  for (const [k, code] of Object.entries(alvos)) {
    try {
      const s = eval(code);
      if (!s) { out[k] = null; continue; }
      out[k] = Object.fromEntries(props.map(p => [p, s[p]]));
    } catch (e) { out[k] = "ERRO " + e.message; }
  }
  out.__htmlClass = document.documentElement.className;
  out.__colorScheme = getComputedStyle(document.documentElement).colorScheme;
  return out;
})()`;
console.log(expr);
