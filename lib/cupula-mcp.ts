import { dominioAtivoNaCupula, dominioLigadoAoSite, podeReligarDominio } from "@/lib/dominio-status-regra";

/**
 * Integracao com o painel da Cupula (MCP) para atribuicao de dominio.
 * Contrato identico ao usado pelos funis/sistema anterior:
 *  - adicionar_dominio (modo proprio) -> cria a zona
 *  - anexar_dominio / vincular_dominio -> liga o dominio ao site do funil
 *  - verificar_dominio -> status do DNS (active = ativo)
 *  - desvincular_dominio / remover_dominio -> solta o dominio
 */

export type CupulaDominio = {
  id: string;
  dominio: string;
  hosts: string[];
  tipo: string;
  site: string;
  dns: string;
  nameservers: string[];
  status?: string;
};

function urlMcp() {
  return (process.env.CUPULA_MCP_URL || "https://cupulaserver.online/mcp").trim();
}

function tokenMcp() {
  return (process.env.CUPULA_MCP_TOKEN || "").trim();
}

function slugDoSite() {
  return (process.env.CUPULA_SITE_SLUG || "cupula-manager").trim() || "cupula-manager";
}

export function slugSiteManager() {
  return slugDoSite();
}

function erroDaFerramenta(result: unknown) {
  if (!result || typeof result !== "object") return "";
  const o = result as { isError?: boolean; content?: Array<{ type?: string; text?: string }> };
  if (!o.isError) return "";
  const texto = (o.content || [])
    .map((c) => String(c?.text || "").trim())
    .filter(Boolean)
    .join(" ")
    .trim();
  return texto || "cupula_erro";
}

function textoDe(valor: unknown): unknown {
  if (valor && typeof valor === "object" && "content" in (valor as object)) {
    const content = (valor as { content?: Array<{ type?: string; text?: string }> }).content || [];
    for (const c of content) {
      if (c?.type === "text" && c.text) {
        try {
          return JSON.parse(c.text);
        } catch {
          return c.text;
        }
      }
    }
  }
  return valor;
}

function listaDe(valor: unknown): CupulaDominio[] {
  const bruto = Array.isArray(valor)
    ? valor
    : valor && typeof valor === "object" && Array.isArray((valor as { dominios?: unknown }).dominios)
      ? (valor as { dominios: unknown[] }).dominios
      : valor
        ? [valor]
        : [];
  return bruto
    .map((x) => {
      const o = x && typeof x === "object" ? (x as Record<string, unknown>) : {};
      const ns = Array.isArray(o.nameservers) ? o.nameservers.map((n) => String(n || "").trim()).filter(Boolean) : [];
      const hosts = Array.isArray(o.hosts) ? o.hosts.map((h) => String(h || "").trim().toLowerCase()).filter(Boolean) : [];
      const dominio = String(o.dominio || o.host || o.domain || "").trim().toLowerCase();
      const siteBruto = String(o.site || "").trim();
      const slugBruto = String(o.slug || "").trim();
      return {
        id: String(o.id || ""),
        dominio,
        hosts: hosts.length ? hosts : dominio ? [dominio] : [],
        tipo: String(o.tipo || ""),
        // `slug` só vale como site quando não parece hostname. Senão um retorno
        // `{ slug: "meusite.com" }` faria o domínio parecer ligado a outro funil.
        site: siteBruto || (slugBruto && !slugBruto.includes(".") ? slugBruto : ""),
        dns: String(o.dns || o.status || ""),
        nameservers: ns,
        status: String(o.status || o.dns || ""),
      };
    })
    .filter((d) => d.dominio || d.id);
}

export async function chamarCupula(nome: string, args: Record<string, string> = {}) {
  const token = tokenMcp();
  if (!token) throw new Error("cupula_token");
  const r = await fetch(urlMcp(), {
    method: "POST",
    // Sem prazo, um MCP lento pendura a rota que chamou (registro de domínio,
    // verificação) até o limite da plataforma.
    signal: AbortSignal.timeout(20_000),
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      method: "tools/call",
      id: Date.now(),
      params: { name: nome, arguments: args },
    }),
  });
  const bruto = (await r.json()) as { error?: { message?: string }; result?: unknown; isError?: boolean };
  if (!r.ok || bruto.error || bruto.isError) {
    throw new Error(bruto.error?.message || `cupula_${r.status}`);
  }
  const falha = erroDaFerramenta(bruto.result);
  if (falha) throw new Error(falha);
  return textoDe(bruto.result);
}

export async function listarDominiosCupula() {
  return listaDe(await chamarCupula("dominios"));
}

export async function acharDominioCupula(host: string) {
  const h = host.trim().toLowerCase();
  return (
    (await listarDominiosCupula()).find(
      (d) => d.dominio === h || d.hosts.includes(h) || d.hosts.includes(`www.${h}`),
    ) || null
  );
}

async function ligarDominioAoSite(ja: CupulaDominio, slug: string, dominio: string) {
  if (!ja.id) throw new Error("cupula_publicar");
  // Domínio que já está na lista se liga com vincular. anexar é o fallback
  // para zona recém-criada, se o painel ainda não aceitar o id.
  try {
    await chamarCupula("vincular_dominio", { id: ja.id, slug });
  } catch (erroVincular) {
    try {
      await chamarCupula("anexar_dominio", { slug, modo: "proprio", dominio });
    } catch {
      throw erroVincular instanceof Error ? erroVincular : new Error("cupula_vinculo");
    }
  }
}

/**
 * Publica o domínio próprio e o liga ao site molde da Cúpula.
 * `slugSite` é o `site_cupula` do funil (`insta-funnel-molde`, não `insta`).
 * Sem slug, usa o site desta Cúpula Manager.
 */
export async function publicarDominioProprio(host: string, slugSite?: string) {
  const dominio = host.trim().toLowerCase();
  const slug = String(slugSite || "").trim() || slugDoSite();
  if (!slug) throw new Error("cupula_site");
  let ja = await acharDominioCupula(dominio);
  if (!ja) {
    const criado = await chamarCupula("adicionar_dominio", { modo: "proprio", dominio });
    const lista = listaDe(criado);
    ja = lista.find((d) => d.dominio === dominio || d.hosts.includes(dominio)) || lista[0] || (await acharDominioCupula(dominio));
  }
  if (!ja) throw new Error("cupula_publicar");
  if (!podeReligarDominio(ja.site, slug)) throw new Error("cupula_site_ocupado");
  if (!dominioLigadoAoSite(ja.site, slug)) {
    await ligarDominioAoSite(ja, slug, dominio);
    ja = (await acharDominioCupula(dominio)) || ja;
  }
  if (!dominioLigadoAoSite(ja.site, slug)) throw new Error("cupula_vinculo");
  return ja;
}

export async function verificarDominioCupula(id: string, host = "") {
  const args: Record<string, string> = {};
  if (id) args.id = id;
  else if (host) {
    const ja = await acharDominioCupula(host);
    if (ja?.id) args.id = ja.id;
    else throw new Error("cupula_dominio");
  } else args.slug = slugDoSite();
  const r = await chamarCupula("verificar_dominio", args);
  const o = r && typeof r === "object" ? (r as Record<string, unknown>) : {};
  const status = String(o.status || o.dns || "").toLowerCase();
  const nameservers = Array.isArray(o.nameservers) ? o.nameservers.map((n) => String(n || "").trim()).filter(Boolean) : [];
  return { status, nameservers, ativo: dominioAtivoNaCupula(status) };
}

export async function cadastrarUrlCupula(slug: string, url: string) {
  const s = String(slug || "").trim();
  const u = String(url || "").trim();
  if (!s || !u) return;
  await chamarCupula("cadastrar_url", { slug: s, url: u });
}

export async function removerUrlCupula(slug: string, url: string) {
  const s = String(slug || "").trim();
  const u = String(url || "").trim();
  if (!s || !u) return;
  try {
    await chamarCupula("remover_url", { slug: s, url: u });
  } catch {
    /* lista pode já não ter o endereço */
  }
}

export async function removerDominioCupula(id: string) {
  if (!id) return;
  try {
    await chamarCupula("desvincular_dominio", { id });
  } catch {
    /* já solto */
  }
  try {
    await chamarCupula("remover_dominio", { id });
  } catch {
    /* zona pode estar em outro site */
  }
}
