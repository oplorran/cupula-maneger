import {
  ButtonLink,
  EmptyState,
  Progress,
  SectionCard,
  StatusBadge,
  Table,
  TableWrap,
  TBody,
  Td,
  Th,
  THead,
  Tr,
} from "@/components/ui";
import { dinheiroConquista } from "@/lib/conquistas-calculo";
import type { LinhaDesafioAdmin } from "@/lib/conquistas";

export function DesafiosDoAfiliado({ linhas }: { linhas: LinhaDesafioAdmin[] }) {
  return (
    <SectionCard
      titulo="Desafios"
      descricao="Janela atual de cada desafio ativo."
      acao={
        <ButtonLink href="/admin/conquistas" variante="secondary" tamanho="sm">
          Ver todos
        </ButtonLink>
      }
      semRecuo
    >
      {linhas.length ? (
        <TableWrap>
          <Table>
            <THead>
              <Tr>
                <Th>Desafio</Th>
                <Th>Funil</Th>
                <Th>Período</Th>
                <Th>Progresso</Th>
                <Th>Estado</Th>
              </Tr>
            </THead>
            <TBody>
              {linhas.map((l) => (
                <Tr key={l.desafioId}>
                  <Td>
                    <span className="inline-flex min-w-40 items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={l.emblemaUrl} alt="" width={32} height={32} className="size-8 shrink-0 rounded-sm bg-muted object-contain" />
                      <span className="whitespace-nowrap">{l.desafioNome}</span>
                    </span>
                  </Td>
                  <Td>
                    {l.funilNome}
                    {l.funilLiberado ? null : (
                      <span className="mt-1 block text-xs text-muted-foreground">Funil não liberado</span>
                    )}
                  </Td>
                  <Td>
                    {l.periodoRotulo}
                    <span className="mt-1 block text-xs text-muted-foreground">{l.janelaRotulo}</span>
                  </Td>
                  <Td>
                    <div className="min-w-36">
                      <Progress
                        valor={l.percentual}
                        tom={l.cumprida ? "ok" : "marca"}
                        papel="progressbar"
                        rotulo={`${l.desafioNome}: ${dinheiroConquista(l.atual)} de ${dinheiroConquista(l.valor)}`}
                      />
                      <p className="mt-1 mb-0 text-xs tabular-nums text-muted-foreground">
                        {dinheiroConquista(l.atual)} de {dinheiroConquista(l.valor)}
                      </p>
                    </div>
                  </Td>
                  <Td>
                    <StatusBadge estado={l.cumprida ? "ok" : "neutro"}>{l.cumprida ? "Cumprido" : "Em progresso"}</StatusBadge>
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableWrap>
      ) : (
        <EmptyState
          titulo="Nenhum desafio cadastrado"
          descricao="Cadastre um desafio em Conquistas para acompanhar este afiliado."
          acao={
            <ButtonLink href="/admin/conquistas" variante="secondary">
              Abrir conquistas
            </ButtonLink>
          }
        />
      )}
    </SectionCard>
  );
}
