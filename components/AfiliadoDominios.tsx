"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FormField,
  Input,
  Mono,
  Select,
  StatusBadge,
  Table,
  TableWrap,
  TBody,
  Td,
  TdVazio,
  Th,
  THead,
  Tr,
} from "@/components/ui";

type Funil = { id: string; nome: string; base_url: string };
type Dominio = {
  id: number; host: string; funil: string; status: string; cupulaId: string; nameservers: string[]; dns: string;
  pixelId: string; pixelTokenSalvo: boolean; tiktokId: string; tiktokTokenSalvo?: boolean;
};

export function AfiliadoDominios({ dominios, funis }: { dominios: Dominio[]; funis: Funil[] }) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [alvoPixels, setAlvoPixels] = useState<Dominio | null>(null);

  async function chamar(payload: Record<string, unknown>, sucesso = "") {
    setErro("");
    setMsg("");
    // Sem `try/catch`, rede caída gerava promise rejeitada e a tela ficava
    // muda — o afiliado clicava e nada acontecia.
    let r: Response;
    try {
      r = await fetch("/api/afiliado/dominios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      setErro("Sem conexão com o servidor. Verifique a rede e tente de novo.");
      return false;
    }
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.ok === false) {
      const motivos: Record<string, string> = {
        formato: "Informe um domínio válido (ex.: meusite.com).",
        funil: "Escolha um funil válido.",
        funil_nao_liberado: "Esse funil não está liberado para você.",
        em_uso: "Este domínio já está cadastrado.",
        cupula: "O painel da Cúpula não respondeu. Tente de novo.",
        pixel: "Pixel deve ter de 10 a 20 dígitos.",
        token: "Informe o token da Meta (CAPI) deste domínio.",
        banco: "Falha no banco.",
      };
      setErro(motivos[String(d.motivo || "")] || "Não foi possível concluir.");
      return false;
    }
    if (sucesso) setMsg(sucesso);
    setAlvoPixels(null);
    router.refresh();
    return true;
  }

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>Cadastrar domínio</CardTitle>
        <CardDescription>O domínio aponta para um funil liberado e usa o pixel e o token deste cadastro.</CardDescription>
      </CardHeader>
      <CardContent>
        {erro && <div className="mb-4 rounded-md bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive" role="alert">{erro}</div>}
        {msg && <div className="mb-4 rounded-md bg-success/10 px-3 py-2 text-sm font-medium text-success" role="status">{msg}</div>}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            const ok = await chamar(
              {
                host: f.get("host"),
                funil: f.get("funil"),
                pixelId: f.get("pixelId"),
                pixelToken: f.get("pixelToken"),
                tiktokId: f.get("tiktokId"),
                tiktokToken: f.get("tiktokToken"),
              },
              "Domínio cadastrado. Aponte os nameservers abaixo no registrador e depois clique em Verificar.",
            );
            if (ok) form.reset();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Domínio" htmlFor="dominio-host" obrigatorio className="mb-0">
              <Input name="host" placeholder="meusite.com" />
            </FormField>
            <FormField label="Funil" htmlFor="dominio-funil" obrigatorio className="mb-0">
              <Select name="funil" defaultValue="">
                <option value="">Selecione...</option>
                {funis.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
              </Select>
            </FormField>
            <FormField label="Pixel da Meta" htmlFor="dominio-pixel" obrigatorio hint="De 10 a 20 dígitos." className="mb-0">
              <Input name="pixelId" inputMode="numeric" pattern="\d{10,20}" placeholder="123456789012345" />
            </FormField>
            <FormField label="Token da Meta (CAPI)" htmlFor="dominio-token" obrigatorio className="mb-0">
              <Input name="pixelToken" type="password" autoComplete="off" placeholder="EAAG..." />
            </FormField>
            <FormField label="Pixel do TikTok" htmlFor="dominio-tiktok" hint="Opcional. Sem ele, o TikTok deste domínio não dispara." className="mb-0">
              <Input name="tiktokId" placeholder="CXXXXXXXXXXXXXXX" />
            </FormField>
            <FormField label="Token do TikTok (Events API)" htmlFor="dominio-tiktok-token" className="mb-0">
              <Input name="tiktokToken" placeholder="Token da Events API" />
            </FormField>
          </div>
          {/* Pixel e token no cadastro: dominio sem par nao envia evento e o
              problema so aparece quando a venda nao e creditada. */}
          <div className="mt-4">
            <Button variante="primary" type="submit">Cadastrar domínio</Button>
          </div>
        </form>
      </CardContent>

      <div className="border-t border-border" />

      <TableWrap>
        <Table>
          <THead>
            <Tr>
              <Th>Domínio</Th>
              <Th>Funil</Th>
              <Th>Status</Th>
              <Th>Nameservers</Th>
              <Th>Pixel / Token</Th>
              <Th className="text-right">Ações</Th>
            </Tr>
          </THead>
          <TBody>
            {dominios.length === 0 ? (
              <TdVazio colunas={6}>Você ainda não cadastrou domínios.</TdVazio>
            ) : dominios.map((d) => (
              <Tr key={d.host}>
                <Td><Mono>{d.host}</Mono></Td>
                <Td>{d.funil || <span className="text-muted-foreground">funil apagado</span>}</Td>
                <Td>
                  <StatusBadge estado={d.status === "ativo" ? "ok" : "aviso"}>{d.status}</StatusBadge>
                </Td>
                <Td className="max-w-[260px]">
                  {d.nameservers.length ? (
                    <div className="grid gap-1">
                      {d.nameservers.map((ns) => (
                        <div key={ns} className="flex items-center gap-2">
                          <Mono className="break-all">{ns}</Mono>
                          <Button tamanho="sm" variante="secondary" onClick={() => navigator.clipboard?.writeText(ns).catch(() => {})}>
                            Copiar
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Mono>-</Mono>
                  )}
                </Td>
                <Td>
                  <div className="flex flex-wrap items-center gap-2">
                    <Mono>{d.pixelId || "-"}</Mono>
                    <StatusBadge estado={d.pixelTokenSalvo ? "ok" : "aviso"}>
                      {d.pixelTokenSalvo ? "token" : "sem token"}
                    </StatusBadge>
                  </div>
                  {!d.pixelTokenSalvo && (
                    <p className="mt-1 mb-0 text-xs text-muted-foreground">
                      Sem token, os eventos deste domínio caem no pixel do produtor.
                    </p>
                  )}
                </Td>
                <Td className="whitespace-nowrap text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      tamanho="sm"
                      variante="secondary"
                      onClick={() => chamar({ host: d.host, verificar: true }, d.status === "ativo" ? "Domínio ativo." : "Ainda pendente. Confira os nameservers no registrador.")}
                    >
                      Verificar
                    </Button>
                    <Button tamanho="sm" variante="secondary" onClick={() => setAlvoPixels(d)}>
                      Pixel/Token
                    </Button>
                    <Button
                      tamanho="sm"
                      variante="destructive"
                      onClick={() => {
                        if (confirm(`Remover ${d.host}?`)) chamar({ host: d.host, remover: true });
                      }}
                    >
                      Remover
                    </Button>
                  </div>
                </Td>
              </Tr>
            ))}
          </TBody>
        </Table>
      </TableWrap>

      {alvoPixels && (
        <CardContent className="border-t border-border pt-6">
          <CardTitle className="mb-4">Pixel e Token de {alvoPixels.host}</CardTitle>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              chamar({
                host: alvoPixels.host,
                pixels: true,
                pixelId: f.get("pixelId"),
                pixelToken: f.get("pixelToken"),
                tiktokId: f.get("tiktokId"),
                tiktokToken: f.get("tiktokToken"),
              }, "Pixel e token salvos.");
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Pixel ID" htmlFor="pixel-alvo-id" className="mb-0">
                <Input name="pixelId" defaultValue={alvoPixels.pixelId} placeholder="123456789012345" />
              </FormField>
              <FormField
                label="Token CAPI"
                htmlFor="pixel-alvo-token"
                hint={alvoPixels.pixelTokenSalvo ? "Token salvo — deixe em branco para manter." : undefined}
                className="mb-0"
              >
                <Input name="pixelToken" type="password" autoComplete="off" placeholder="EAAG..." />
              </FormField>
              <FormField label="Pixel TikTok" htmlFor="pixel-alvo-tiktok" className="mb-0">
                <Input name="tiktokId" defaultValue={alvoPixels.tiktokId} placeholder="CXXXXXXXXXXXXXXX" />
              </FormField>
              <FormField
                label="Token TikTok"
                htmlFor="pixel-alvo-tiktok-token"
                hint={alvoPixels.tiktokTokenSalvo ? "Token salvo — deixe em branco para manter." : undefined}
                className="mb-0"
              >
                <Input name="tiktokToken" type="password" autoComplete="off" placeholder="Token da Events API" />
              </FormField>
            </div>
            <div className="mt-4 flex gap-2">
              <Button variante="primary" type="submit">Salvar</Button>
              <Button variante="secondary" onClick={() => setAlvoPixels(null)}>Cancelar</Button>
            </div>
          </form>
        </CardContent>
      )}
    </Card>
  );
}

type Checkout = {
  funil: string; funilNome: string; idioma: string; produto: string; plataforma: string; parametro: string;
  codigo: string; link: string; entrada: string;
};

/**
 * Links do afiliado, um por produto.
 *
 * O link já sai com o código do slot (não o do front): ao contrário do que
 * parecia, cada produto tem o seu, e o do upsell não serve no front. Aqui o
 * afiliado copia o do produto que vai divulgar, sem montar URL na mão.
 */
export function AfiliadoLinks({
  codigo,
  checkouts,
  funisLiberados,
}: {
  codigo: string;
  checkouts: Checkout[];
  funisLiberados: number;
}) {
  const [copiado, setCopiado] = useState("");
  const [busca, setBusca] = useState("");

  function copiar(texto: string) {
    navigator.clipboard?.writeText(texto).catch(() => {});
    setCopiado(texto);
    setTimeout(() => setCopiado(""), 1500);
  }

  const termo = busca.trim().toLowerCase();
  const visiveis = termo
    ? checkouts.filter((c) =>
        [c.funil, c.funilNome, c.idioma, c.produto, c.codigo, c.link, c.entrada]
          .filter(Boolean)
          .some((campo) => String(campo).toLowerCase().includes(termo)),
      )
    : checkouts;
  const funis = Array.from(new Set(visiveis.map((c) => c.funil)));

  if (funisLiberados === 0) {
    return (
      <Card className="mb-4">
        <CardHeader>
          <CardTitle>Meus produtos</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="m-0 text-sm text-muted-foreground">
            Nenhum funil liberado para você ainda. O administrador atribui o funil e os códigos, e os links aparecem aqui.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className="mb-4">
        <CardHeader>
          <CardTitle>Minha identificação</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-3 flex items-center gap-2">
            <Mono className="rounded-sm bg-muted px-2 py-1 text-sm font-semibold">{codigo}</Mono>
            <Button tamanho="sm" variante="secondary" onClick={() => copiar(codigo)}>
              {copiado === codigo ? "Copiado!" : "Copiar"}
            </Button>
          </div>
          <p className="m-0 text-sm text-muted-foreground">
            O código de comissão é <b>de cada produto</b>: ele já vem dentro do link abaixo. O que você divulga é o link do
            produto — não troque o código dele pelo de outro passo. O link de entrada usa a identificação acima.
          </p>
        </CardContent>
      </Card>

      <Card className="mb-4">
        <CardContent>
          <FormField label="Buscar produto, idioma ou código" htmlFor="busca-links" className="mb-0">
            <Input id="busca-links" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="basic, pt, PPA…" />
          </FormField>
        </CardContent>
      </Card>

      {funis.map((f) => {
        const nome = visiveis.find((c) => c.funil === f)?.funilNome || f;
        const doFunil = visiveis.filter((c) => c.funil === f);
        const entradas = Array.from(new Set(doFunil.map((c) => `${c.idioma}|${c.entrada}`)))
          .map((chave) => {
            const [idioma, entrada] = chave.split("|");
            return { idioma, entrada };
          })
          .filter((e) => e.entrada);
        return (
          <Card className="mb-4" key={f}>
            <CardHeader>
              <CardTitle>{nome}</CardTitle>
            </CardHeader>
            {entradas.length > 0 && (
              <CardContent>
                <p className="mt-0 mb-2 text-sm font-medium">Link de entrada</p>
                <div className="grid gap-2">
                  {entradas.map((e) => (
                    <div key={e.idioma} className="flex flex-wrap items-center gap-2">
                      <Mono>{e.idioma}</Mono>
                      <Mono className="break-all">{e.entrada}</Mono>
                      <Button tamanho="sm" variante="secondary" onClick={() => copiar(e.entrada)}>
                        {copiado === e.entrada ? "Copiado!" : "Copiar entrada"}
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            )}
            <TableWrap>
              <Table>
                <THead>
                  <Tr>
                    <Th>Idioma</Th>
                    <Th>Produto</Th>
                    <Th>Código</Th>
                    <Th>Link (divulgar)</Th>
                    <Th className="text-right">Ações</Th>
                  </Tr>
                </THead>
                <TBody>
                  {doFunil.map((c) => (
                    <Tr key={`${c.funil}|${c.idioma}|${c.produto}`}>
                      <Td>{c.idioma}</Td>
                      <Td><Mono>{c.produto}</Mono></Td>
                      <Td>
                        {c.codigo ? (
                          <Mono>{c.codigo}</Mono>
                        ) : (
                          <StatusBadge estado="aviso">sem código</StatusBadge>
                        )}
                      </Td>
                      <Td className="max-w-[360px] break-all">
                        <Mono>{c.link || <span className="text-muted-foreground">funil sem site</span>}</Mono>
                      </Td>
                      <Td className="whitespace-nowrap text-right">
                        {/* Sem código o gateway devolve 409: o link existe mas não
                            atribui a ninguém. Copiar mesmo assim mandava o
                            afiliado divulgar um link que não paga. */}
                        {c.link ? (
                          <div className="flex justify-end gap-2">
                            <Button
                              tamanho="sm"
                              variante="secondary"
                              onClick={() => copiar(c.link)}
                              disabled={!c.codigo}
                              title={c.codigo ? "Copiar link" : "Sem código neste produto: o checkout recusa a venda"}
                            >
                              {copiado === c.link ? "Copiado!" : "Copiar link"}
                            </Button>
                            <a
                              className="inline-flex h-8 items-center justify-center rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground shadow-xs no-underline"
                              href={c.link}
                              target="_blank"
                              rel="noreferrer"
                              // Abrir continua possível, mas sem código o
                              // checkout devolve 409 — avisamos antes do clique
                              // em vez de deixar o afiliado descobrir na tela
                              // de erro do gateway.
                              title={c.codigo ? "Abrir a página do produto" : "Abre, mas o gateway recusa sem código (409)"}
                            >
                              Abrir
                            </a>
                          </div>
                        ) : null}
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </TableWrap>
          </Card>
        );
      })}

      {funis.length === 0 && (
        <Card className="mb-4">
          <CardContent>
            <p className="m-0 text-sm text-muted-foreground">
              {termo ? "Nenhum produto corresponde à busca." : "O administrador ainda não cadastrou produtos neste funil."}
            </p>
          </CardContent>
        </Card>
      )}
    </>
  );
}

export function TesteCheckout({
  funis,
  produtos,
  codigo,
}: {
  funis: Funil[];
  produtos: Array<{ funil: string; idioma: string; produto: string }>;
  codigo: string;
}) {
  const [host, setHost] = useState("");
  const [funil, setFunil] = useState(funis[0]?.id || "");
  const idiomas = Array.from(new Set(produtos.filter((p) => p.funil === funil).map((p) => p.idioma)));
  const [idioma, setIdioma] = useState(idiomas[0] || "en");
  const slots = produtos.filter((p) => p.funil === funil && p.idioma === idioma).map((p) => p.produto);
  const slotPadrao = slots.find((s) => s === "basic" || s === "basico") || slots[0] || "";
  const [slot, setSlot] = useState(slotPadrao);
  const [res, setRes] = useState("");
  const [carregando, setCarregando] = useState(false);
  const idiomaEfetivo = idiomas.includes(idioma) ? idioma : idiomas[0] || "en";
  const slotEfetivo = slots.includes(slot) ? slot : slotPadrao;

  const motivos: Record<string, string> = {
    funil_indisponivel: "Funil desligado ou fora do catálogo.",
    idioma_indisponivel: "O funil não publicou esse idioma.",
    funil_nao_liberado: "Esse funil não está liberado para você.",
    afiliado_desconhecido: "Identificação de afiliado não encontrada.",
    codigo_do_slot: "Você não tem código cadastrado neste produto — peça ao administrador.",
    plataforma_sem_codigo: "O checkout deste produto não aceita código de afiliado.",
    checkout_nao_encontrado: "O administrador não cadastrou checkout para este produto.",
    checkout_vazio: "Este checkout está vazio: o produto existe, mas ainda não tem link de pagamento.",
    pagina_nao_cadastrada: "A página deste produto ainda não está cadastrada no funil.",
    precisa_slot: "Escolha o produto deste checkout.",
    checkout_fora_da_pagina: "Esse produto não entra na página informada.",
  };

  async function testar() {
    setCarregando(true);
    setRes("");
    try {
      const url = `/api/checkout/gateway?funil=${encodeURIComponent(funil)}&idioma=${encodeURIComponent(idiomaEfetivo)}&slot=${encodeURIComponent(slotEfetivo)}&aff=${encodeURIComponent(codigo)}`;
      const r = await fetch(url);
      const d = await r.json();
      const partes: string[] = [];
      partes.push(d.ok ? `Checkout resolvido: ${d.url}` : `${motivos[String(d.motivo)] || d.motivo}`);
      if (host) {
        const rp = await fetch(`/api/pixel?host=${encodeURIComponent(host)}&funil=${encodeURIComponent(funil)}&idioma=${encodeURIComponent(idiomaEfetivo)}&aff=${encodeURIComponent(codigo)}`);
        const dp = await rp.json();
        partes.push(dp.pixel_id ? `Pixel do domínio ${host}: ${dp.pixel_id}` : `Domínio ${host} sem pixel configurado`);
      }
      setRes(partes.join("\n"));
    } catch {
      setRes("Não foi possível testar agora.");
    }
    setCarregando(false);
  }

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>Teste rápido de checkout</CardTitle>
        <CardDescription>
          Confere se o checkout do produto sai com o seu código e, se informar o domínio, qual pixel ele usa.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="Domínio (opcional)" htmlFor="teste-host" className="mb-0">
            <Input value={host} onChange={(e) => setHost(e.target.value)} placeholder="meusite.com" />
          </FormField>
          <FormField label="Funil" htmlFor="teste-funil" className="mb-0">
            <Select
              value={funil}
              onChange={(e) => {
                setFunil(e.target.value);
                setIdioma("");
                setSlot("");
              }}
            >
              {funis.map((f) => <option key={f.id} value={f.id}>{f.nome || f.id}</option>)}
            </Select>
          </FormField>
          <FormField label="Idioma" htmlFor="teste-idioma" className="mb-0">
            <Select value={idiomaEfetivo} onChange={(e) => { setIdioma(e.target.value); setSlot(""); }}>
              {idiomas.map((i) => <option key={i} value={i}>{i}</option>)}
            </Select>
          </FormField>
          <FormField label="Produto" htmlFor="teste-produto" className="mb-0">
            <Select value={slotEfetivo} onChange={(e) => setSlot(e.target.value)}>
              {slots.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </FormField>
        </div>
        <div className="mt-4">
          <Button variante="primary" onClick={testar} disabled={carregando || !funil || !slotEfetivo} carregando={carregando}>
            {carregando ? "Testando..." : "Rodar teste"}
          </Button>
        </div>
        {res && (
          <pre className="mt-4 overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs whitespace-pre-wrap">{res}</pre>
        )}
      </CardContent>
    </Card>
  );
}
