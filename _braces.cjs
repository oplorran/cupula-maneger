// Conta chaves por linha e lista onde o saldo fica negativo ou sobra no fim.
const fs = require("fs");
const f = process.argv[2];
const src = fs.readFileSync(f, "utf8");
// remove comentarios
const clean = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
const lines = clean.split(/\r?\n/);
let depth = 0;
lines.forEach((l, i) => {
  const abre = (l.match(/\{/g) || []).length;
  const fecha = (l.match(/\}/g) || []).length;
  depth += abre - fecha;
  if (depth < 0) console.log(`NEGATIVO linha ${i + 1}: ${depth} | ${l.trim().slice(0, 60)}`);
});
console.log(`saldo final de chaves: ${depth}`);

// mostra todo abre-bloco e o contexto imediato
console.log("\n-- aberturas de bloco --");
lines.forEach((l, i) => {
  if (/\{\s*$/.test(l) && /^[.:@a-zA-Z*]/.test(l.trim())) console.log(`${i + 1}: ${l.trim().slice(0, 50)}`);
});
