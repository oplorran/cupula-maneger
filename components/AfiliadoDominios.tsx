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
import { idiomaPadraoPainel, idiomasOrdenados, mesmoIdioma, rotuloIdioma } from "@/lib/idioma-painel";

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
        sem_site: "Este funil ainda não tem site molde na Cúpula.",
        em_uso: "Este domínio já está cadastrado.",
        cupula: "O domínio não ficou ligado ao funil. Tente de novo.",
        vazio: "Domínio não encontrado.",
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
        <CardDescription>O domínio aponta para um funil liberado. O pixel da Meta fica no produto; aqui o TikTok continua opcional.</CardDescription>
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
                tiktokId: f.get("tiktokId"),
                tiktokToken: f.get("tiktokToken"),
              },
              "Domínio cadastrado. Aponte os nameservers no registrador. Ao abrir esta página, o painel confere o status sozinho.",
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
            <FormField label="Pixel do TikTok" htmlFor="dominio-tiktok" hint="Opcional. Sem ele, o TikTok deste domínio não dispara." className="mb-0">
              <Input name="tiktokId" placeholder="CXXXXXXXXXXXXXXX" />
            </FormField>
            <FormField label="Token do TikTok (Events API)" htmlFor="dominio-tiktok-token" className="mb-0">
              <Input name="tiktokToken" placeholder="Token da Events API" />
            </FormField>
          </div>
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
                      Pixel da Meta legado. O pixel principal fica no produto.
                    </p>
                  )}
                </Td>
                <Td className="whitespace-nowrap text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      tamanho="sm"
                      variante="secondary"
                      onClick={async () => {
                        setErro("");
                        setMsg("");
                        let r: Response;
                        try {
                          r = await fetch("/api/afiliado/dominios", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ host: d.host, verificar: true }),
                          });
                        } catch {
                          setErro("Sem conexão com o servidor. Verifique a rede e tente de novo.");
                          return;
                        }
                        const resp = await r.json().catch(() => ({}));
                        if (!r.ok || resp.ok === false) {
                          setErro(
                            resp.motivo === "cupula"
                              ? "O domínio ainda não ficou ligado ao funil. Tente de novo."
                              : resp.motivo === "sem_site"
                                ? "Este funil ainda não tem site molde na Cúpula."
                                : "Não foi possível conferir o domínio agora.",
                          );
                          return;
                        }
                        setMsg(resp.ativo ? "Domínio ativo." : "Ainda pendente. A troca de nameservers pode levar algumas horas.");
                        router.refresh();
                      }}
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

export function TesteCheckout({
  funis,
  produtos,
  codigo,
  idiomaFixo,
  funilFixo,
  idiomaInicial,
}: {
  funis: Funil[];
  produtos: Array<{ funil: string; idioma: string; produto: string }>;
  codigo: string;
  idiomaFixo?: string;
  funilFixo?: string;
  idiomaInicial?: string;
}) {
  const [host, setHost] = useState("");
  const [funil, setFunil] = useState(funilFixo || funis[0]?.id || "");
  const funilAtual = funilFixo || funil;
  const idiomas = idiomasOrdenados(produtos.filter((p) => p.funil === funilAtual).map((p) => p.idioma));
  const idiomaPedido = idiomaInicial && idiomas.some((i) => mesmoIdioma(i, idiomaInicial)) ? idiomaInicial : "";
  const [idioma, setIdioma] = useState(idiomaFixo || idiomaPedido || idiomaPadraoPainel(idiomas));
  const idiomaAtual = idiomaFixo || idioma;
  const slots = produtos.filter((p) => p.funil === funilAtual && mesmoIdioma(p.idioma, idiomaAtual)).map((p) => p.produto);
  const slotPadrao = slots.find((s) => s === "basic" || s === "basico") || slots[0] || "";
  const [slot, setSlot] = useState(slotPadrao);
  const [res, setRes] = useState("");
  const [carregando, setCarregando] = useState(false);
  const idiomaEfetivo = idiomaFixo || (idiomas.some((i) => mesmoIdioma(i, idioma)) ? idioma : idiomaPadraoPainel(idiomas));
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
      const url = `/api/checkout/gateway?funil=${encodeURIComponent(funilAtual)}&idioma=${encodeURIComponent(idiomaEfetivo)}&slot=${encodeURIComponent(slotEfetivo)}&aff=${encodeURIComponent(codigo)}`;
      const r = await fetch(url);
      const d = await r.json();
      const partes: string[] = [];
      partes.push(d.ok ? `Checkout resolvido: ${d.url}` : `${motivos[String(d.motivo)] || d.motivo}`);
      const hostPixel = host || (() => {
        try { return new URL(funis.find((f) => f.id === funilAtual)?.base_url || "").hostname; } catch { return ""; }
      })();
      const rp = await fetch(`/api/pixel?host=${encodeURIComponent(hostPixel)}&funil=${encodeURIComponent(funilAtual)}&idioma=${encodeURIComponent(idiomaEfetivo)}&slot=${encodeURIComponent(slotEfetivo)}&aff=${encodeURIComponent(codigo)}`);
      const dp = await rp.json();
      const fonte = dp.fonte === "produto" ? "produto" : dp.fonte === "dominio" ? "domínio" : dp.fonte === "produtor" ? "produtor" : "";
      partes.push(dp.pixel_id ? `Pixel${fonte ? ` (${fonte})` : ""}: ${dp.pixel_id}` : "Nenhum pixel resolvido para este produto");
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
          Escolha o funil, o idioma e o produto e clique em Rodar teste. O resultado mostra se o checkout sai com o seu
          código e qual pixel a página usa: produto, domínio ou produtor. Este teste não abre o funil e não gera venda.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="Domínio (opcional)" htmlFor="teste-host" className="mb-0">
            <Input value={host} onChange={(e) => setHost(e.target.value)} placeholder="meusite.com" />
          </FormField>
          {funilFixo ? null : (
          <FormField label="Funil" htmlFor="teste-funil" className="mb-0">
            <Select
              value={funilAtual}
              onChange={(e) => {
                setFunil(e.target.value);
                setIdioma("");
                setSlot("");
              }}
            >
              {funis.map((f) => <option key={f.id} value={f.id}>{f.nome || f.id}</option>)}
            </Select>
          </FormField>
          )}
          {idiomaFixo ? null : (
          <FormField label="Idioma" htmlFor="teste-idioma" className="mb-0">
            <Select value={idiomaEfetivo} onChange={(e) => { setIdioma(e.target.value); setSlot(""); }}>
              {idiomas.map((i) => <option key={i} value={i}>{rotuloIdioma(i)}</option>)}
            </Select>
          </FormField>
          )}
          <FormField label="Produto" htmlFor="teste-produto" className="mb-0">
            <Select value={slotEfetivo} onChange={(e) => setSlot(e.target.value)}>
              {slots.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </FormField>
        </div>
        <div className="mt-4">
          <Button variante="primary" onClick={testar} disabled={carregando || !funilAtual || !slotEfetivo} carregando={carregando}>
            {carregando ? "Testando..." : "Rodar teste"}
          </Button>
        </div>
        {res && (
          <>
            <pre className="mt-4 overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs whitespace-pre-wrap">{res}</pre>
            <p className="mt-2 mb-0 text-xs text-muted-foreground">
              Checkout resolvido significa que o link de pagamento saiu. Pixel (produto) é o seu. Sem pixel do produto, a
              página usa o do domínio; sem domínio, o do produtor. Isso não é uma venda.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
