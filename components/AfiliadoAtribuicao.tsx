"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  Alert,
  Button,
  ButtonLink,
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
  Th,
  THead,
  Tr,
} from "@/components/ui";
import { idiomaPadraoPainel, idiomasOrdenados, mesmoIdioma, rotuloIdioma } from "@/lib/idioma-painel";
import { linkDoProduto as linkDe } from "@/lib/link-produto";

type Produto = { idioma: string; slot: string; link: string; plataforma: string; codigo: string };
type Funil = { id: string; nome: string; base_url: string; ativo: boolean; liberado: boolean; produtos: Produto[]; faltando: number };

const PLATAFORMA: Record<string, string> = { perfectpay: "PerfectPay", paggins: "Paggins" };
/**
 * Atribuir um funil ao afiliado, com os códigos de cada produto.
 *
 * É uma tela só de propósito: liberar sem código deixava upsell vendendo como
 * tráfego do produtor, e o aviso disso precisa estar onde a pessoa decide.
 */
export function AfiliadoAtribuicao({
  afiliadoId,
  funis,
}: {
  afiliadoId: number;
  funis: Funil[];
}) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [aberto, setAberto] = useState<string>("");
  const [rascunho, setRascunho] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState<string>("");
  const [idiomaPorFunil, setIdiomaPorFunil] = useState<Record<string, string>>({});

  const chave = (funil: string, p: Produto) => `${funil}|${p.idioma}|${p.slot}`;
  const valor = (funil: string, p: Produto) => rascunho[chave(funil, p)] ?? p.codigo;

  async function enviar(f: Funil, liberado: boolean) {
    setErro("");
    setMsg("");
    setEnviando(f.id);
    // Sem filtro: o backend trata código vazio como "apagar". Filtrando aqui,
    // limpar o campo não chegava ao banco e o código antigo continuava valendo.
    const codigos = f.produtos.map((p) => ({ idioma: p.idioma, slot: p.slot, codigo: valor(f.id, p) }));
    try {
      const r = await fetch("/api/admin/afiliados/atribuicao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ afiliadoId, funil: f.id, liberado, codigos }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.ok === false) {
        const motivos: Record<string, string> = {
          formato: `Formato do código não bate com a plataforma do checkout (${d.detalhe || ""}). Use PPA… na PerfectPay e o código da conta na Paggins.`,
          em_uso: `O código ${d.detalhe || ""} já pertence a outro afiliado.`,
          plataforma: `O checkout ${d.detalhe || ""} não aceita código de afiliado.`,
          dados: "Dados incompletos.",
        };
        setErro(motivos[String(d.motivo || "")] || "Não foi possível salvar.");
        return;
      }
      // O backend devolve `faltando`: salvar com buraco é permitido, mas o
      // aviso precisa aparecer senão a pessoa acha que está tudo pronto.
      const faltando = Number(d.faltando || 0);
      if (liberado && faltando > 0) {
        setMsg(`Funil "${f.nome}" atribuído, mas ${faltando} produto(s) seguem sem código: esses passos vendem como tráfego do produtor.`);
      } else {
        setMsg(liberado ? `Funil "${f.nome}" atribuído.` : `Funil "${f.nome}" revogado.`);
      }
      setRascunho({});
      router.refresh();
    } catch {
      setErro("Sem conexão com o servidor.");
    } finally {
      setEnviando("");
    }
  }

  if (!funis.length) {
    return (
      <Card className="mb-4">
        <CardHeader>
          <CardTitle>Funis atribuídos</CardTitle>
          <CardDescription>
            Nenhum funil cadastrado ainda. Cadastre em <b>Funis</b> antes de atribuir.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>Funis atribuídos</CardTitle>
        <CardDescription>
          Abra o funil, informe o código de cada produto e salve. Liberar um funil <b>sem</b> o código do upsell faz a
          venda desse passo entrar como tráfego do produtor.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {erro ? <Alert tom="erro">{erro}</Alert> : null}
        {msg ? <Alert tom="ok">{msg}</Alert> : null}

        {/* `<ul>/<li>` de verdade: antes eram divs com classe de lista, sem papel
            de lista para o leitor de tela. */}
        <ul className="m-0 grid list-none gap-3 p-0">
          {funis.map((f) => {
            const expandido = aberto === f.id;
            return (
              <li key={f.id} className="rounded-lg border border-border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variante="secondary"
                    tamanho="sm"
                    onClick={() => setAberto(expandido ? "" : f.id)}
                  >
                    {expandido ? "Fechar" : "Abrir"}
                  </Button>
                  <span className="font-medium">{f.nome}</span>
                  <Mono>{f.id}</Mono>
                  <StatusBadge estado={f.ativo ? "ok" : "neutro"}>{f.ativo ? "funil ativo" : "funil desligado"}</StatusBadge>
                  <StatusBadge estado={f.liberado ? "info" : "neutro"}>{f.liberado ? "atribuído" : "não atribuído"}</StatusBadge>
                  {f.liberado && f.faltando > 0 ? (
                    <StatusBadge estado="aviso">{f.faltando} produto(s) sem código</StatusBadge>
                  ) : null}
                  <span className="ml-auto flex gap-1.5">
                    {f.liberado ? (
                      <Button
                        variante="destructive"
                        tamanho="sm"
                        disabled={enviando === f.id}
                        aria-busy={enviando === f.id}
                        onClick={() => {
                          // Revogar tira o link do afiliado do ar na hora. Sem
                          // avisar, ele descobre pelo cliente reclamando.
                          const comCodigo = f.produtos.filter((p) => p.codigo).length;
                          const aviso = comCodigo
                            ? `Revogar ${f.nome}? O link deste funil para de funcionar. Os ${comCodigo} código(s) já preenchidos continuam salvos e voltam se você atribuir de novo.`
                            : `Revogar ${f.nome}? O link deste funil para de funcionar.`;
                          if (confirm(aviso)) enviar(f, false);
                        }}
                      >
                        Revogar
                      </Button>
                    ) : (
                      <Button
                        tamanho="sm"
                        onClick={() => {
                          if (!expandido) {
                            setAberto(f.id);
                            return;
                          }
                          enviar(f, true);
                        }}
                        disabled={enviando === f.id}
                        aria-busy={enviando === f.id}
                      >
                        {expandido ? "Salvar e atribuir" : "Atribuir"}
                      </Button>
                    )}
                  </span>
                </div>

                {expandido ? (
                  <div className="mt-3">
                    {f.produtos.length === 0 ? (
                      <p className="m-0 text-sm text-muted-foreground">
                        Este funil não tem checkout cadastrado. Cadastre os produtos na tela <b>Funis → {f.nome}</b>.
                      </p>
                    ) : (
                      <div className="grid gap-3">
                        {(() => {
                          const idiomasFunil = idiomasOrdenados(f.produtos.map((p) => p.idioma));
                          const escolhido = idiomaPorFunil[f.id];
                          const idiomaAtivo = escolhido && idiomasFunil.some((i) => mesmoIdioma(i, escolhido))
                            ? escolhido
                            : idiomaPadraoPainel(idiomasFunil);
                          return idiomasFunil.length > 1 ? (
                            <FormField label="Idioma" htmlFor={`idioma-atribuicao-${f.id}`} className="mb-0 max-w-xs">
                              <Select
                                value={idiomaAtivo}
                                aria-label={`Idioma dos códigos de ${f.nome}`}
                                onChange={(e) => setIdiomaPorFunil({ ...idiomaPorFunil, [f.id]: e.target.value })}
                              >
                                {idiomasFunil.map((i) => (
                                  <option key={i} value={i}>
                                    {rotuloIdioma(i)} ({f.produtos.filter((p) => mesmoIdioma(p.idioma, i)).length})
                                  </option>
                                ))}
                              </Select>
                            </FormField>
                          ) : null;
                        })()}
                        <TableWrap>
                          <Table>
                            <THead>
                              <Tr>
                                <Th>Idioma</Th>
                                <Th>Produto</Th>
                                <Th>Plataforma</Th>
                                <Th>Código</Th>
                                <Th>Link pronto</Th>
                              </Tr>
                            </THead>
                            <TBody>
                              {f.produtos.filter((p) => {
                                const idiomasFunil = idiomasOrdenados(f.produtos.map((x) => x.idioma));
                                const escolhido = idiomaPorFunil[f.id];
                                const idiomaAtivo = escolhido && idiomasFunil.some((i) => mesmoIdioma(i, escolhido))
                                  ? escolhido
                                  : idiomaPadraoPainel(idiomasFunil);
                                return mesmoIdioma(p.idioma, idiomaAtivo);
                              }).map((p) => {
                                const checkoutVazio = !String(p.link || "").trim();
                                const link = checkoutVazio ? "" : linkDe(f.base_url, { ...p, funil: f.id }, valor(f.id, p));
                                return (
                                  <Tr key={chave(f.id, p)}>
                                    <Td>{rotuloIdioma(p.idioma)}</Td>
                                    <Td>
                                      <Mono>{p.slot}</Mono>
                                    </Td>
                                    <Td>
                                      {checkoutVazio ? (
                                        <StatusBadge estado="aviso" detalhe="Este slot não tem URL de checkout.">
                                          Checkout vazio
                                        </StatusBadge>
                                      ) : (
                                        <StatusBadge estado="neutro">{PLATAFORMA[p.plataforma] || p.plataforma || "-"}</StatusBadge>
                                      )}
                                    </Td>
                                    <Td>
                                      {checkoutVazio ? (
                                        <span className="text-sm font-medium text-warning">Checkout vazio — sem código a pedir</span>
                                      ) : (
                                        <>
                                          <Input
                                            className="min-w-36"
                                            placeholder={p.plataforma === "paggins" ? "código da conta" : "PPA…"}
                                            value={valor(f.id, p)}
                                            aria-label={`Código de ${rotuloIdioma(p.idioma)}/${p.slot}`}
                                            // Vazio é permitido (apaga), mas avisa antes de
                                            // salvar: o slot fica vendendo sem atribuição.
                                            aria-invalid={!valor(f.id, p).trim()}
                                            onChange={(e) => setRascunho({ ...rascunho, [chave(f.id, p)]: e.target.value })}
                                          />
                                          {!valor(f.id, p).trim() ? (
                                            <span className="mt-1 block text-xs font-medium text-destructive">vazio</span>
                                          ) : null}
                                        </>
                                      )}
                                    </Td>
                                    <Td>
                                      {checkoutVazio ? (
                                        <StatusBadge estado="aviso">Checkout vazio</StatusBadge>
                                      ) : link ? (
                                        <ButtonLink href={link} variante="secondary" tamanho="sm" target="_blank" rel="noreferrer">
                                          Abrir
                                        </ButtonLink>
                                      ) : (
                                        <span className="text-xs text-muted-foreground">sem site/base</span>
                                      )}
                                    </Td>
                                  </Tr>
                                );
                              })}
                            </TBody>
                          </Table>
                        </TableWrap>
                        <div>
                          <Button onClick={() => enviar(f, true)} disabled={enviando === f.id} aria-busy={enviando === f.id}>
                            {enviando === f.id ? "Salvando…" : "Salvar funil"}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

export { linkDoProduto as linkDe } from "@/lib/link-produto";
