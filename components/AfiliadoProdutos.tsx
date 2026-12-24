"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  EmptyState,
  FormField,
  Input,
  Mono,
  Select,
  StatusBadge,
} from "@/components/ui";
import { idiomaPadraoPainel, idiomasOrdenados, mesmoIdioma, rotuloIdioma } from "@/lib/idioma-painel";

type Checkout = {
  funil: string;
  funilNome: string;
  idioma: string;
  produto: string;
  codigo: string;
  link: string;
};

type Dominio = {
  host: string;
  status: string;
  nameservers: string[];
  dns: string;
};

export type CardProduto = {
  funil: string;
  funilNome: string;
  idioma: string;
  entrada: string;
  previa: string;
  hostAtivo: string;
  pixelId: string;
  tokenSalvo: boolean;
  productCodes: string[];
  slotsSemCodigo: number;
  dominio: Dominio | null;
  checkouts: Checkout[];
};

const MOTIVOS: Record<string, string> = {
  formato: "Informe um domínio válido (ex.: meusite.com).",
  funil: "Escolha um funil válido.",
  funil_nao_liberado: "Esse funil não está liberado para você.",
  em_uso: "Este domínio já está cadastrado.",
  cupula: "O painel da Cúpula não respondeu. Tente de novo.",
  pixel: "Pixel deve ter de 10 a 20 dígitos.",
  token: "Informe o token da Meta (CAPI).",
  sem_product_code: "Este produto ainda não tem código Perfect Pay cadastrado. O pixel não foi salvo.",
  idioma: "Este funil não publicou esse idioma.",
  banco: "Falha no banco.",
};

export function AfiliadoProdutos({
  codigo,
  cards,
  funisLiberados,
  idiomaInicial,
}: {
  codigo: string;
  cards: CardProduto[];
  funisLiberados: number;
  idiomaInicial?: string;
}) {
  const router = useRouter();
  const [copiado, setCopiado] = useState("");
  const [pixelAlvo, setPixelAlvo] = useState<CardProduto | null>(null);
  const [dominioAlvo, setDominioAlvo] = useState<CardProduto | null>(null);
  const [dnsAlvo, setDnsAlvo] = useState<{ host: string; nameservers: string[]; status: string } | null>(null);
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [idiomaPorFunil, setIdiomaPorFunil] = useState<Record<string, string>>({});

  const funis = useMemo(() => {
    const ordem: string[] = [];
    const mapa = new Map<string, CardProduto[]>();
    for (const card of cards) {
      if (!mapa.has(card.funil)) {
        ordem.push(card.funil);
        mapa.set(card.funil, []);
      }
      mapa.get(card.funil)?.push(card);
    }
    return ordem.map((id) => ({ id, cards: mapa.get(id) || [] }));
  }, [cards]);

  function idiomaDoFunil(itens: CardProduto[]) {
    const idiomas = idiomasOrdenados(itens.map((c) => c.idioma));
    const escolhido = idiomaPorFunil[itens[0]?.funil || ""];
    if (escolhido && idiomas.some((i) => mesmoIdioma(i, escolhido))) return escolhido;
    if (idiomaInicial && idiomas.some((i) => mesmoIdioma(i, idiomaInicial))) {
      return idiomas.find((i) => mesmoIdioma(i, idiomaInicial)) || idiomaPadraoPainel(idiomas);
    }
    return idiomaPadraoPainel(idiomas);
  }

  function copiar(texto: string) {
    navigator.clipboard?.writeText(texto).catch(() => {});
    setCopiado(texto);
    setTimeout(() => setCopiado(""), 1500);
  }

  async function salvarPixel(form: HTMLFormElement) {
    if (!pixelAlvo) return;
    setErro("");
    setMsg("");
    setSalvando(true);
    const f = new FormData(form);
    try {
      const r = await fetch("/api/afiliado/pixel-produto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          funil: pixelAlvo.funil,
          idioma: pixelAlvo.idioma,
          pixelId: f.get("pixelId"),
          pixelToken: f.get("pixelToken"),
          productName: `${pixelAlvo.funilNome} ${pixelAlvo.idioma}`,
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.ok === false) {
        setErro(MOTIVOS[String(d.motivo || "")] || "Não foi possível salvar o pixel.");
        return;
      }
      setMsg("Pixel e token salvos neste produto.");
      setPixelAlvo(null);
      router.refresh();
    } catch {
      setErro("Sem conexão com o servidor. Verifique a rede e tente de novo.");
    } finally {
      setSalvando(false);
    }
  }

  async function chamarDominio(payload: Record<string, unknown>) {
    setErro("");
    setMsg("");
    setSalvando(true);
    try {
      const r = await fetch("/api/afiliado/dominios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.ok === false) {
        setErro(MOTIVOS[String(d.motivo || "")] || "Não foi possível concluir.");
        return null;
      }
      router.refresh();
      return d as { nameservers?: string[]; host?: string; status?: string; ativo?: boolean };
    } catch {
      setErro("Sem conexão com o servidor. Verifique a rede e tente de novo.");
      return null;
    } finally {
      setSalvando(false);
    }
  }

  if (funisLiberados === 0) {
    return (
      <Card className="mb-4">
        <EmptyState
          variante="pagina"
          titulo="Nenhum produto liberado"
          descricao="O administrador atribui o funil e os códigos. Os cards aparecem aqui quando isso acontecer."
        />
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
            Divulgue o link de entrada do card. O pixel deste produto vale na URL padrão do produtor e no seu domínio.
          </p>
        </CardContent>
      </Card>

      {erro && !pixelAlvo && !dominioAlvo && (
        <Alert tom="erro" className="mb-4">{erro}</Alert>
      )}
      {msg && <Alert tom="ok" papel="status" className="mb-4">{msg}</Alert>}

      <div className="mb-4 grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
        {funis.map((grupo) => {
          const idiomas = idiomasOrdenados(grupo.cards.map((c) => c.idioma));
          const idiomaAtivo = idiomaDoFunil(grupo.cards);
          const card = grupo.cards.find((c) => mesmoIdioma(c.idioma, idiomaAtivo)) || grupo.cards[0];
          if (!card) return null;
          const pixelOk = Boolean(card.pixelId && card.tokenSalvo);
          const semCodigoCheckout = card.checkouts.filter((c) => !c.codigo).length;
          return (
            <Card key={grupo.id} className="h-full min-w-0">
              <CardHeader>
                <div className="flex flex-col gap-2">
                  <div className="min-w-0">
                    <CardTitle className="break-words">{card.funilNome}</CardTitle>
                    <CardDescription>
                      {card.hostAtivo ? `Entrada no domínio ${card.hostAtivo}` : "Entrada na URL padrão do produtor"}
                      {idiomas.length === 1 ? ` · ${rotuloIdioma(card.idioma)}` : ""}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge estado={pixelOk ? "ok" : "aviso"}>{pixelOk ? "pixel salvo" : "sem pixel"}</StatusBadge>
                    {card.dominio ? (
                      <StatusBadge estado={card.dominio.status === "ativo" ? "ok" : "aviso"}>
                        {card.dominio.status}
                      </StatusBadge>
                    ) : (
                      <StatusBadge estado="aviso">sem domínio</StatusBadge>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col">
                {idiomas.length > 1 ? (
                  <FormField label="Idioma" htmlFor={`idioma-card-${grupo.id}`} className="mb-3">
                    <Select
                      value={idiomaAtivo}
                      aria-label={`Idioma de ${card.funilNome}`}
                      onChange={(e) => setIdiomaPorFunil({ ...idiomaPorFunil, [grupo.id]: e.target.value })}
                    >
                      {idiomas.map((i) => (
                        <option key={i} value={i}>{rotuloIdioma(i)}</option>
                      ))}
                    </Select>
                  </FormField>
                ) : null}
                <div className="overflow-hidden rounded-lg bg-muted ring-1 ring-foreground/10">
                  {card.previa ? (
                    <iframe
                      title={`Prévia da entrada ${card.funilNome} ${card.idioma}`}
                      src={card.previa}
                      className="pointer-events-none h-[180px] w-full bg-background"
                      loading="lazy"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <p className="m-0 flex h-[180px] items-center justify-center px-4 text-center text-sm text-muted-foreground">Funil ainda sem site publicado.</p>
                  )}
                </div>
                <p className="mt-2 mb-0 text-xs text-muted-foreground">Prévia só da página de entrada.</p>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Mono className="min-w-0 flex-1 break-all text-xs">{card.entrada || "sem link"}</Mono>
                </div>

                {card.productCodes.length === 0 && (
                  <Alert tom="aviso" className="mt-3">
                    Este idioma ainda não tem código de produto Perfect Pay. O pixel não pode ser salvo até o produtor cadastrar.
                  </Alert>
                )}
                {card.slotsSemCodigo > 0 && card.productCodes.length > 0 && (
                  <p className="mt-2 mb-0 text-xs text-muted-foreground">
                    {card.slotsSemCodigo} checkout{card.slotsSemCodigo > 1 ? "s" : ""} deste idioma ainda sem código de produto. O pixel vale para os códigos já cadastrados.
                  </p>
                )}
                {semCodigoCheckout > 0 && (
                  <p className="mt-2 mb-0 text-xs text-muted-foreground">
                    {semCodigoCheckout} checkout{semCodigoCheckout > 1 ? "s" : ""} ainda sem o seu código de comissão.
                  </p>
                )}

                <div className="mt-auto flex flex-wrap gap-2 pt-4">
                  <Button
                    variante="primary"
                    disabled={!card.entrada}
                    onClick={() => copiar(card.entrada)}
                  >
                    {copiado === card.entrada ? "Copiado!" : "Copiar entrada"}
                  </Button>
                  <Button variante="secondary" onClick={() => { setErro(""); setPixelAlvo(card); }}>
                    Pixel/Token
                  </Button>
                  <Button variante="secondary" onClick={() => { setErro(""); setDominioAlvo(card); }}>
                    Domínio
                  </Button>
                  {card.entrada ? (
                    <a
                      className="inline-flex h-8 items-center justify-center rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground shadow-xs no-underline"
                      href={card.entrada}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Abrir
                    </a>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {funis.length === 0 && (
        <Card className="mb-4">
          <EmptyState
            titulo="Nenhum produto encontrado"
            descricao="Os funis liberados aparecem aqui, cada um com os idiomas publicados."
          />
        </Card>
      )}

      <Dialog
        aberto={Boolean(pixelAlvo)}
        onAbertoChange={(aberto) => { if (!aberto) setPixelAlvo(null); }}
        titulo={pixelAlvo ? `Pixel de ${pixelAlvo.funilNome} · ${rotuloIdioma(pixelAlvo.idioma)}` : "Pixel"}
        descricao="Um pixel vale para este produto neste idioma, inclusive na URL padrão do produtor."
        acoes={
          <>
            <Button variante="secondary" onClick={() => setPixelAlvo(null)}>Cancelar</Button>
            <Button
              variante="primary"
              carregando={salvando}
              disabled={!pixelAlvo || pixelAlvo.productCodes.length === 0}
              onClick={() => {
                const form = document.getElementById("form-pixel-produto") as HTMLFormElement | null;
                if (form) salvarPixel(form);
              }}
            >
              Salvar
            </Button>
          </>
        }
      >
        {pixelAlvo && (
          <form id="form-pixel-produto" onSubmit={(e) => { e.preventDefault(); salvarPixel(e.currentTarget); }}>
            {erro && <Alert tom="erro" className="mb-3">{erro}</Alert>}
            {pixelAlvo.productCodes.length === 0 ? (
              <Alert tom="aviso">Sem código de produto cadastrado, o pixel não é gravado.</Alert>
            ) : (
              <p className="mt-0 mb-3 text-sm text-muted-foreground">
                Códigos deste card: {pixelAlvo.productCodes.join(", ")}
              </p>
            )}
            <FormField label="Pixel da Meta" htmlFor="card-pixel" obrigatorio hint="De 10 a 20 dígitos.">
              <Input id="card-pixel" name="pixelId" inputMode="numeric" defaultValue={pixelAlvo.pixelId} placeholder="123456789012345" />
            </FormField>
            <FormField
              label="Token da Meta (CAPI)"
              htmlFor="card-token"
              obrigatorio={!pixelAlvo.tokenSalvo}
              hint={pixelAlvo.tokenSalvo ? "Token salvo — deixe em branco para manter." : undefined}
            >
              <Input id="card-token" name="pixelToken" type="password" autoComplete="off" placeholder="EAAG..." />
            </FormField>
          </form>
        )}
      </Dialog>

      <Dialog
        aberto={Boolean(dominioAlvo)}
        onAbertoChange={(aberto) => { if (!aberto) setDominioAlvo(null); }}
        titulo={dominioAlvo ? `Domínio de ${dominioAlvo.funilNome}` : "Domínio"}
        descricao="O domínio aponta para este funil e vale para todos os idiomas. Depois do cadastro, a Cúpula devolve os nameservers para você colar no registrador."
        tamanho="lg"
        acoes={
          dominioAlvo?.dominio ? (
            <>
              <Button variante="secondary" onClick={() => setDominioAlvo(null)}>Fechar</Button>
              <Button
                variante="secondary"
                carregando={salvando}
                onClick={async () => {
                  if (!dominioAlvo.dominio) return;
                  const d = await chamarDominio({ host: dominioAlvo.dominio.host, verificar: true });
                  if (d) {
                    setMsg(d.ativo ? "Domínio ativo." : "Ainda pendente. A troca de nameservers pode levar algumas horas.");
                    setDominioAlvo({
                      ...dominioAlvo,
                      dominio: {
                        ...dominioAlvo.dominio,
                        status: d.ativo ? "ativo" : "pendente",
                      },
                    });
                  }
                }}
              >
                Verificar
              </Button>
              <Button
                variante="destructive"
                onClick={async () => {
                  if (!dominioAlvo.dominio) return;
                  if (!confirm(`Remover ${dominioAlvo.dominio.host}?`)) return;
                  const d = await chamarDominio({ host: dominioAlvo.dominio.host, remover: true });
                  if (d) setDominioAlvo(null);
                }}
              >
                Remover
              </Button>
            </>
          ) : (
            <>
              <Button variante="secondary" onClick={() => setDominioAlvo(null)}>Cancelar</Button>
              <Button
                variante="primary"
                carregando={salvando}
                onClick={() => {
                  const form = document.getElementById("form-dominio-card") as HTMLFormElement | null;
                  form?.requestSubmit();
                }}
              >
                Cadastrar domínio
              </Button>
            </>
          )
        }
      >
        {dominioAlvo && (
          <>
            {erro && <Alert tom="erro" className="mb-3">{erro}</Alert>}
            {dominioAlvo.dominio ? (
              <div className="grid gap-3">
                <p className="m-0 text-sm">
                  <Mono>{dominioAlvo.dominio.host}</Mono>{" "}
                  <StatusBadge estado={dominioAlvo.dominio.status === "ativo" ? "ok" : "aviso"}>
                    {dominioAlvo.dominio.status}
                  </StatusBadge>
                </p>
                <p className="m-0 text-sm text-muted-foreground">
                  No registrador, troque os nameservers pelos valores abaixo. A alteração pode levar algumas horas.
                </p>
                {dominioAlvo.dominio.nameservers.length ? (
                  dominioAlvo.dominio.nameservers.map((ns) => (
                    <div key={ns} className="flex items-center gap-2">
                      <Mono className="break-all">{ns}</Mono>
                      <Button tamanho="sm" variante="secondary" onClick={() => copiar(ns)}>
                        {copiado === ns ? "Copiado!" : "Copiar"}
                      </Button>
                    </div>
                  ))
                ) : (
                  <p className="m-0 text-sm text-muted-foreground">A Cúpula ainda não devolveu nameservers. Abra esta página de novo em instantes ou use Verificar.</p>
                )}
              </div>
            ) : (
              <form
                id="form-dominio-card"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  const d = await chamarDominio({
                    host: f.get("host"),
                    funil: dominioAlvo.funil,
                    tiktokId: f.get("tiktokId"),
                    tiktokToken: f.get("tiktokToken"),
                  });
                  if (!d) return;
                  setDominioAlvo(null);
                  setDnsAlvo({
                    host: String(f.get("host") || ""),
                    nameservers: d.nameservers || [],
                    status: d.status || "pendente",
                  });
                }}
              >
                <FormField label="Domínio" htmlFor="card-host" obrigatorio>
                  <Input id="card-host" name="host" placeholder="meusite.com" />
                </FormField>
                <FormField label="Pixel do TikTok" htmlFor="card-tiktok" hint="Opcional. O TikTok continua no domínio neste ciclo.">
                  <Input id="card-tiktok" name="tiktokId" placeholder="CXXXXXXXXXXXXXXX" />
                </FormField>
                <FormField label="Token do TikTok (Events API)" htmlFor="card-tiktok-token">
                  <Input id="card-tiktok-token" name="tiktokToken" type="password" autoComplete="off" />
                </FormField>
              </form>
            )}
          </>
        )}
      </Dialog>

      <Dialog
        aberto={Boolean(dnsAlvo)}
        onAbertoChange={(aberto) => { if (!aberto) setDnsAlvo(null); }}
        titulo="Aponte o domínio no registrador"
        descricao="Cole estes nameservers no painel onde o domínio foi comprado. Ao abrir Produtos ou Domínios, o painel confere o status sozinho."
        acoes={<Button variante="primary" onClick={() => setDnsAlvo(null)}>Entendi</Button>}
      >
        {dnsAlvo && (
          <div className="grid gap-3">
            <p className="m-0 text-sm">
              Domínio <Mono>{dnsAlvo.host}</Mono>{" "}
              <StatusBadge estado={dnsAlvo.status === "ativo" ? "ok" : "aviso"}>{dnsAlvo.status}</StatusBadge>
            </p>
            {dnsAlvo.nameservers.length ? (
              dnsAlvo.nameservers.map((ns) => (
                <div key={ns} className="flex items-center gap-2">
                  <Mono className="break-all">{ns}</Mono>
                  <Button tamanho="sm" variante="secondary" onClick={() => copiar(ns)}>
                    {copiado === ns ? "Copiado!" : "Copiar"}
                  </Button>
                </div>
              ))
            ) : (
              <Alert tom="aviso">A Cúpula ainda não devolveu nameservers. Abra Domínios de novo em instantes ou use Verificar.</Alert>
            )}
          </div>
        )}
      </Dialog>
    </>
  );
}
