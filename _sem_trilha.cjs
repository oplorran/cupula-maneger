const fs = require("fs");

/**
 * Remove a trilha do corpo das páginas.
 *
 * A trilha agora é do header (a referência faz exatamente isso), então manter
 * no corpo duplicaria a informação. Some o import e a linha que a renderiza.
 */
const ARQUIVOS = [
  "app/admin/(painel)/page.tsx",
  "app/admin/(painel)/afiliados/page.tsx",
  "app/admin/(painel)/afiliados/[id]/page.tsx",
  "app/admin/(painel)/dominios/page.tsx",
  "app/admin/(painel)/eventos/page.tsx",
  "app/admin/(painel)/funis/page.tsx",
  "app/admin/(painel)/funis/[id]/page.tsx",
  "app/admin/(painel)/pixels/page.tsx",
  "app/admin/(painel)/vendas/page.tsx",
  "app/afiliado/(painel)/dominios/page.tsx",
  "app/afiliado/(painel)/links/page.tsx",
];

for (const arquivo of ARQUIVOS) {
  if (!fs.existsSync(arquivo)) {
    console.log("SKIP", arquivo);
    continue;
  }
  const antes = fs.readFileSync(arquivo, "utf8");
  let t = antes;

  // bloco JSX de várias linhas (itens em array) ou de uma linha
  t = t.replace(/[ \t]*<Breadcrumb\b[\s\S]*?\/>\r?\n/g, "");
  // sobre o `itens` multi-linha caso o fechamento tenha ficado
  t = t.replace(/[ \t]*<Breadcrumb[\s\S]*?itens=\{\[[\s\S]*?\]\}[^>]*\/>\r?\n/g, "");

  // import: retira só o identificador, preservando o resto do grupo
  t = t.replace(/import \{ Breadcrumb, ?([^}]+)\} from "@\/components\/ui";/, 'import { $1} from "@/components/ui";');

  if (t === antes) {
    console.log("SEM MUDANCA", arquivo);
    continue;
  }
  fs.writeFileSync(arquivo, t);
  console.log("OK", arquivo);
}
