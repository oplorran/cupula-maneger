import { Percent, Trophy, Users, Wallet } from "lucide-react";

import { CorridaPainel } from "@/components/CorridaPainel";
import { SeletorMesCorrida } from "@/components/SeletorMesCorrida";
import {
  Badge,
  EmptyState,
  MetricCard,
  PageHeader,
  SectionCard,
  Table,
  TableWrap,
  TBody,
  Td,
  Th,
  THead,
  Tr,
} from "@/components/ui";
import { sessaoAdmin } from "@/lib/auth";
import {
  dinheiroCorrida,
  mesesDisponiveis,
  pecaCorridaDe,
  percentualMeta,
} from "@/lib/corrida-calculo";
import { placarCorridaDoMes } from "@/lib/corrida-mensal";
import { rotuloAfiliado } from "@/lib/rotulo-afiliado";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminCorridaPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>;
}) {
  if (!(await sessaoAdmin())) return null;
  const { mes } = await searchParams;
  const dados = await placarCorridaDoMes(mes);
  const meses = mesesDisponiveis();
  const lider = dados.lider;
  const progresso = lider ? percentualMeta(lider.comissao, dados.metaMacbook) : 0;

  return (
    <>
      <PageHeader
        titulo="Corrida"
        descricao={`Comissões líquidas de ${dados.mes.rotuloMes} · ${dados.mes.rotuloParcial}`}
      />

      <SeletorMesCorrida mes={dados.mes.chave} meses={meses} />

      {dados.linhas.length === 0 ? (
        <EmptyState
          variante="pagina"
          titulo="Nenhum afiliado na disputa"
          descricao="Cadastre afiliados para montar o placar da corrida."
        />
      ) : (
        <>
          <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              rotulo="Líder"
              valor={lider?.nomePublico || "—"}
              detalhe={lider ? rotuloAfiliado(lider.nome, lider.email) || "Sem cadastro" : undefined}
              icone={<Trophy />}
              tom="destaque"
            />
            <MetricCard
              rotulo="Comissão do líder"
              valor={dinheiroCorrida(lider?.comissao || 0)}
              detalhe={lider ? `Ritmo de ${dinheiroCorrida(lider.ritmo)}` : undefined}
              icone={<Wallet />}
            />
            <MetricCard
              rotulo="Meta MacBook"
              valor={`${Math.round(progresso)}%`}
              detalhe={`R$ 50 mil Ray-Ban · R$ 100 mil MacBook`}
              icone={<Percent />}
            />
            <MetricCard
              rotulo="Total do grupo"
              valor={dinheiroCorrida(dados.totalComissao)}
              detalhe={`${dados.naDisputa} na disputa`}
              icone={<Users />}
            />
          </div>

          <CorridaPainel dados={pecaCorridaDe(dados)} progresso={progresso} />

          <SectionCard
            titulo="Ranking da corrida"
            descricao="Conferência com nome de cadastro. O post usa o nome público."
            semRecuo
          >
            <TableWrap>
              <Table>
                <THead>
                  <Tr>
                    <Th>Posição</Th>
                    <Th>Afiliado</Th>
                    <Th>Nome no post</Th>
                    <Th>Vendas</Th>
                    <Th>Comissão</Th>
                  </Tr>
                </THead>
                <TBody>
                  {dados.linhas.map((linha, i) => (
                    <Tr key={linha.afiliadoId}>
                      <Td>{linha.posicao}</Td>
                      <Td>
                        <span className="inline-flex flex-wrap items-center gap-2">
                          {rotuloAfiliado(linha.nome, linha.email) || "Sem cadastro"}
                          {i === 0 ? <Badge tom="marca">Líder</Badge> : null}
                          {linha.acimaRayBan ? <Badge tom="ok">Ray-Ban</Badge> : null}
                          {dados.primeiroMacbookId === linha.afiliadoId ? (
                            <Badge tom="aviso">MacBook</Badge>
                          ) : null}
                        </span>
                      </Td>
                      <Td>{linha.nomePublico}</Td>
                      <Td>{linha.vendas}</Td>
                      <Td>{dinheiroCorrida(linha.comissao)}</Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </TableWrap>
          </SectionCard>
        </>
      )}
    </>
  );
}
