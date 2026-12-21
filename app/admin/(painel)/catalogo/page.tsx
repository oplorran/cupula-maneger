"use client";

import { useState } from "react";

import {
  ActionsMenu,
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  Checkbox,
  Dialog,
  EmptyState,
  FieldRow,
  FormField,
  Input,
  MetricCard,
  Mono,
  PageHeader,
  Pagination,
  RadioGroup,
  SectionCard,
  Select,
  Sheet,
  Skeleton,
  StatusBadge,
  Switch,
  TabPanel,
  Table,
  TableWrap,
  TBody,
  Td,
  TdVazio,
  Textarea,
  Th,
  THead,
  Tabs,
  TooltipProvider,
  Tr,
} from "@/components/ui";

export default function CatalogoPage() {
  const [dialogo, setDialogo] = useState(false);
  const [gaveta, setGaveta] = useState(false);
  const [marcado, setMarcado] = useState(true);
  const [radio, setRadio] = useState("capi");
  const [cor, setCor] = useState(false);

  return (
    <TooltipProvider>
      <div className="p-6">
        <PageHeader
          titulo="Catálogo de componentes"
          descricao="Página temporária de validação visual dos dois temas."
          meta={<Badge tom="info">v1</Badge>}
          acao={<Button variante="primary">Ação primária</Button>}
        />

        <SectionCard titulo="Botões" descricao="Variantes, tamanhos e estados.">
          <div className="flex flex-wrap items-center gap-2">
            <Button variante="primary">Primário</Button>
            <Button variante="secondary">Secundário</Button>
            <Button variante="ghost">Fantasma</Button>
            <Button variante="destructive">Destrutivo</Button>
            <Button disabled>Desativado</Button>
            <Button carregando>Carregando</Button>
            <Button variante="primary" tamanho="sm">
              Pequeno
            </Button>
            <ButtonLink href="#" variante="secondary">
              Como link
            </ButtonLink>
          </div>
        </SectionCard>

        <SectionCard titulo="Selos" descricao="Estado sempre com texto.">
          <div className="flex flex-wrap gap-2">
            <StatusBadge estado="ok">Aprovado</StatusBadge>
            <StatusBadge estado="erro">Recusado</StatusBadge>
            <StatusBadge estado="aviso">Pendente</StatusBadge>
            <StatusBadge estado="info">Processando</StatusBadge>
            <StatusBadge estado="neutro">Rascunho</StatusBadge>
            <Badge tom="marca">Identidade</Badge>
          </div>
        </SectionCard>

        <SectionCard titulo="Avisos" descricao="Tom e papel independentes.">
          <div className="grid gap-2">
            <Alert tom="ok" papel="status" titulo="Publicado">
              As alterações já estão no ar.
            </Alert>
            <Alert tom="erro" papel="alert" titulo="Falhou">
              O domínio não respondeu.
            </Alert>
            <Alert tom="aviso">Explicação sem urgência.</Alert>
            <Alert tom="info" onFechar={() => undefined}>
              Com botão de fechar.
            </Alert>
          </div>
        </SectionCard>

        <SectionCard titulo="Campos" descricao="Ligação por id e descrição.">
          <FieldRow>
            <FormField label="Nome" htmlFor="cat-nome" hint="Como aparece no recibo." obrigatorio className="min-w-[220px] flex-1">
              <Input placeholder="Ex.: Ana" />
            </FormField>
            <FormField label="E-mail" htmlFor="cat-email" erro="E-mail inválido." className="min-w-[220px] flex-1">
              <Input type="email" defaultValue="ana@" invalido />
            </FormField>
          </FieldRow>
          <FormField label="Status" htmlFor="cat-status" hint="Filtra as vendas." className="max-w-[240px]">
            <Select id="cat-status" defaultValue="approved">
              <option value="approved">Aprovado</option>
              <option value="refunded">Reembolsado</option>
            </Select>
          </FormField>
          <FormField label="Observação" htmlFor="cat-obs" className="max-w-[420px]">
            <Textarea id="cat-obs" placeholder="Notas internas" />
          </FormField>
          <div className="flex flex-col gap-2">
            <Checkbox rotulo="Aceito os termos" defaultChecked />
            <Checkbox rotulo="Desativado" disabled />
            <Checkbox rotulo="Controlado" checked={cor} onChange={(e) => setCor(e.target.checked)} />
            <Switch rotulo="Enviar CAPI" descricao="Vale na hora." checked={marcado} onCheckedChange={setMarcado} />
            <RadioGroup
              nome="cat-radio"
              rotulo="Modo de envio"
              valor={radio}
              onValorChange={setRadio}
              opcoes={[
                { valor: "capi", rotulo: "Servidor (CAPI)" },
                { valor: "pixel", rotulo: "Navegador (Pixel)" },
              ]}
            />
          </div>
        </SectionCard>

        <SectionCard titulo="Métricas e vazio">
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <MetricCard rotulo="Vendas hoje" valor="12" detalhe="+3 vs. ontem" />
            <MetricCard rotulo="Receita" valor="R$ 1.480" tom="destaque" />
            <MetricCard rotulo="Falhas CAPI" valor="2" tom="alerta" />
          </div>
          <Card className="p-6">
            <EmptyState
              titulo="Nenhum domínio"
              descricao="Cadastre um domínio para começar a receber eventos."
              acao={<Button variante="primary">Cadastrar</Button>}
            />
          </Card>
        </SectionCard>

        <SectionCard titulo="Tabela" descricao="Cabeçalho com escopo e vazio.">
          <TableWrap>
            <Table>
              <THead>
                <Tr>
                  <Th>Pedido</Th>
                  <Th>Status</Th>
                  <Th>Ações</Th>
                </Tr>
              </THead>
              <TBody>
                <Tr>
                  <Td>
                    <Mono>PP-8821</Mono>
                  </Td>
                  <Td>
                    <StatusBadge estado="ok">Aprovado</StatusBadge>
                  </Td>
                  <Td>
                    <ActionsMenu
                      rotulo="Ações do pedido PP-8821"
                      itens={[
                        { rotulo: "Ver detalhes", onSelect: () => undefined },
                        { rotulo: "Reenviar CAPI", onSelect: () => undefined },
                        { rotulo: "Estornar", onSelect: () => undefined, perigo: true },
                      ]}
                    />
                  </Td>
                </Tr>
                <Tr>
                  <Td colSpan={3}>
                    <TdVazio colunas={3}>Fim da lista.</TdVazio>
                  </Td>
                </Tr>
              </TBody>
            </Table>
          </TableWrap>
          <div className="mt-3">
            <Pagination paginaAtual={2} totalPaginas={5} hrefPagina={(p) => `?p=${p}`} />
          </div>
        </SectionCard>

        <SectionCard titulo="Sobreposições">
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setDialogo(true)}>Abrir diálogo</Button>
            <Button onClick={() => setGaveta(true)}>Abrir gaveta</Button>
          </div>
        </SectionCard>

        <SectionCard titulo="Abas e esqueleto">
          <Tabs valorPadrao="a" rotulo="Exemplo" itens={[{ valor: "a", rotulo: "Geral" }, { valor: "b", rotulo: "Avançado", contador: 3 }]}>
            <TabPanel valor="a">Conteúdo geral.</TabPanel>
            <TabPanel valor="b">Conteúdo avançado.</TabPanel>
          </Tabs>
          <div className="mt-3 grid gap-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-9 w-full" />
          </div>
        </SectionCard>

        <Dialog
          aberto={dialogo}
          onAbertoChange={setDialogo}
          titulo="Confirmar estorno"
          descricao="O valor volta ao comprador em até 5 dias."
          acoes={
            <>
              <Button onClick={() => setDialogo(false)}>Cancelar</Button>
              <Button variante="primary" onClick={() => setDialogo(false)}>
                Estornar
              </Button>
            </>
          }
        >
          <FormField label="Motivo" htmlFor="cat-motivo">
            <Input placeholder="Ex.: duplicidade" />
          </FormField>
        </Dialog>

        <Sheet
          aberto={gaveta}
          onAbertoChange={setGaveta}
          titulo="Novo domínio"
          acoes={
            <>
              <Button onClick={() => setGaveta(false)}>Cancelar</Button>
              <Button variante="primary" onClick={() => setGaveta(false)}>
                Salvar
              </Button>
            </>
          }
        >
          <FormField label="Endereço" htmlFor="cat-dominio">
            <Input placeholder="exemplo.com" />
          </FormField>
        </Sheet>
      </div>
    </TooltipProvider>
  );
}
