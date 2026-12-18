const postcss = require("postcss");
const tw = require("@tailwindcss/postcss");
const fs = require("fs");
const f = process.argv[2];
const src = fs.readFileSync(f, "utf8");
// simula o bundler resolvendo os @import relativos
postcss([tw()])
  .process(src, { from: f })
  .then((r) => console.log(`OK ${f}, saida`, r.css.length, "bytes"))
  .catch((e) => {
    console.log(`FALHOU ${f}:`, e.message);
    console.log("linha:", e.line, "col:", e.column);
    const lines = src.split(/\r?\n/);
    for (let i = Math.max(0, (e.line || 1) - 3); i < Math.min(lines.length, (e.line || 1) + 2); i++) {
      console.log(`${i + 1}| ${lines[i]}`);
    }
  });
