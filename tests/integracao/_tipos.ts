// Tipos da API que os cenarios de `tests/integracao/*.mts` recebem.
// Só forma; a implementação vive no runner `_rodar.mts`.
import type { NextResponse } from "next/server";

export type Pergunta = (texto: string) => string;
export type Sql = (texto: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;
export type Ok = (rotulo: string, condicao: boolean, detalhe?: string) => void;

export type Rotas = {
  webhook: (req: Request) => Promise<NextResponse>;
  pixel: (req: Request) => Promise<NextResponse>;
  gateway: (req: Request) => Promise<NextResponse>;
  pagina: (req: Request) => Promise<NextResponse>;
  enrich: (req: Request) => Promise<NextResponse>;
};

export type Api = {
  ok: Ok;
  sql: Sql;
  assinar: (raw: string, segredo?: string) => Record<string, string>;
  webhook: (
    corpo: unknown,
    opcoes?: { token?: string; headers?: Record<string, string>; assinado?: boolean },
  ) => Request;
  pixel: (host: string) => Request;
  gateway: (q: Record<string, string>) => Request;
  pagina: (q: Record<string, string>) => Request;
  enrich: (corpo: Record<string, unknown>, ip?: string) => Request;
  rotas: Rotas;
};
