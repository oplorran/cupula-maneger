const postcss = require("postcss");
const fs = require("fs");
for (const f of ["app/styles/tokens.css", "app/styles/tokens.legacy.css", "app/globals.css"]) {
  try {
    postcss.parse(fs.readFileSync(f, "utf8"), { from: f });
    console.log(`OK ${f}`);
  } catch (e) {
    console.log(`ERRO ${f}: ${e.reason} @ linha ${e.line} col ${e.column}`);
    const lines = fs.readFileSync(f, "utf8").split(/\r?\n/);
    for (let i = Math.max(0, e.line - 4); i < Math.min(lines.length, e.line + 3); i++) {
      console.log(`${i + 1}| ${lines[i]}`);
    }
  }
}
