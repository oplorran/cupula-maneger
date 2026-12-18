const fs = require("fs");

const alvos = [
  ["app/admin/(painel)/pixels/page.tsx", "Pixels do produtor", "Fallback de Pixel/Token por funil e idioma quando o domínio não tem configuração própria"],
  ["app/admin/(painel)/funis/page.tsx", "Funis", "Catálogo de funis. O manager não cria site: cadastre o site na Cúpula e aponte aqui (id = FUNNEL_FUNIL_ID)."],
  ["app/admin/(painel)/afiliados/page.tsx", "Afiliados", "Cadastro sem código — o código pertence ao checkout de cada produto"],
  ["app/afiliado/(painel)/links/page.tsx", "Links", "Um link por produto, já com o seu código"],
  ["app/afiliado/(painel)/dominios/page.tsx", "Domínios", "Seu domínio próprio apontando para o funil liberado"],
];

for (const [arquivo, titulo, desc] of alvos) {
  let t = fs.readFileSync(arquivo, "utf8");

  // <div className="titulo-pagina"> ... </div> (bloco inteiro, até o fechamento na coluna 6)
  const re = /      <div className="titulo-pagina">\n[\s\S]*?\n      <\/div>\n/;
  if (!re.test(t)) {
    console.log("NAO CASOU:", arquivo);
    continue;
  }

  const novo = `      <PageHeader titulo="${titulo}" descricao="${desc}" />\n`;
  t = t.replace(re, novo);

  // import: primeira linha de import local existente
  if (!/from "@\/components\/ui"/.test(t)) {
    t = t.replace(/^(import .*\n)/m, `import { PageHeader } from "@/components/ui";\n$1`);
  }

  fs.writeFileSync(arquivo, t);
  console.log("OK", arquivo);
}
