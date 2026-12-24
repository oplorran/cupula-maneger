"use client";

import { useState } from "react";
import { Medal } from "lucide-react";

import { Badge, Card, CardContent, Progress, StatusBadge } from "@/components/ui";
import { dinheiroConquista } from "@/lib/conquistas-calculo";
import type { ItemConquista } from "@/lib/conquistas";

export function CartaoConquista({ item }: { item: ItemConquista }) {
  const [falhou, setFalhou] = useState(false);
  const estado = item.cumprida ? "ok" : "neutro";
  const rotuloEstado = item.cumprida ? "Cumprido" : "Em progresso";

  return (
    <Card className="gap-4 py-4">
      <CardContent className="flex gap-3">
        <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
          {falhou ? (
            <Medal className="size-6 text-muted-foreground" aria-hidden />
          ) : (
            // Emblema vem da API autenticada; o nome já está no card.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.emblemaUrl}
              alt=""
              width={56}
              height={56}
              className="size-14 object-contain"
              onError={() => setFalhou(true)}
            />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="m-0 truncate text-sm font-semibold" title={item.nome}>
              {item.nome}
            </h3>
            <Badge tom="marca">{item.tipo === "marco" ? "Marco" : "Desafio"}</Badge>
            <StatusBadge estado={estado}>{rotuloEstado}</StatusBadge>
          </div>
          {item.tipo === "desafio" ? (
            <p className="mt-1 mb-0 text-xs text-muted-foreground">
              {item.funilNome} · {item.periodoRotulo}
              {item.janelaRotulo ? ` · ${item.janelaRotulo}` : ""}
            </p>
          ) : (
            <p className="mt-1 mb-0 text-xs text-muted-foreground">Comissão acumulada</p>
          )}
          <div className="mt-3">
            <Progress
              valor={item.percentual}
              tom={item.cumprida ? "ok" : "marca"}
              papel="progressbar"
              rotulo={`${item.nome}: ${dinheiroConquista(item.atual)} de ${dinheiroConquista(item.valor)}`}
            />
            <p className="mt-2 mb-0 text-sm tabular-nums">
              {dinheiroConquista(item.atual)} de {dinheiroConquista(item.valor)}
              {item.cumprida ? null : (
                <span className="text-muted-foreground"> · faltam {dinheiroConquista(item.falta)}</span>
              )}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
