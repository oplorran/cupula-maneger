import { sql } from "./db";
import { FUSO_VENDAS } from "./filtro-vendas";
import { garantirSchema } from "./schema";
import {
  META_MACBOOK,
  META_RAYBAN,
  indiceCorteRayBan,
  lerMesCorrida,
  nomePublicoCorrida,
  primeiroABaterMeta,
  ritmoProjetado,
  type LinhaCorrida,
  type PlacarCorridaDados,
} from "./corrida-calculo";

export type { LinhaCorrida, PlacarCorridaDados };

const STATUS_ADMIN = ["approved"];

export async function placarCorridaDoMes(chaveMes?: string, agora = new Date()): Promise<PlacarCorridaDados> {
  await garantirSchema();
  const mes = lerMesCorrida(chaveMes, agora);
  const params: unknown[] = [STATUS_ADMIN, mes.de, mes.ate];
  const janela = `v.criado_em >= (($2::date)::timestamp AT TIME ZONE '${FUSO_VENDAS}')
      AND v.criado_em < ((($3::date + 1)::timestamp) AT TIME ZONE '${FUSO_VENDAS}')`;

  const rows = await sql<{
    afiliado_id: number;
    nome: string | null;
    email: string | null;
    ativo: boolean;
    vendas: number;
    comissao: string;
  }>(
    `WITH donos AS (
       SELECT DISTINCT ON (lower(c.codigo))
              lower(c.codigo) AS codigo,
              c.afiliado_id
         FROM afiliado_codigos c
        WHERE c.codigo IS NOT NULL AND btrim(c.codigo) <> ''
        ORDER BY lower(c.codigo), c.id
     ),
     placar AS (
       SELECT d.afiliado_id,
              count(*)::int AS vendas,
              COALESCE(sum(v.comissao), 0) AS comissao
         FROM vendas v
         JOIN donos d ON d.codigo = lower(v.codigo)
        WHERE v.status = ANY($1::text[])
          AND v.codigo IS NOT NULL
          AND btrim(v.codigo) <> ''
          AND ${janela}
        GROUP BY d.afiliado_id
     )
     SELECT a.id AS afiliado_id,
            a.nome,
            a.email,
            a.ativo,
            COALESCE(p.vendas, 0)::int AS vendas,
            COALESCE(p.comissao, 0) AS comissao
       FROM afiliados a
       LEFT JOIN placar p ON p.afiliado_id = a.id
      WHERE a.ativo = true
         OR p.afiliado_id IS NOT NULL
      ORDER BY COALESCE(p.comissao, 0) DESC, COALESCE(p.vendas, 0) DESC, a.id ASC`,
    params,
  );

  const vendasCronologicas = await sql<{ afiliado_id: number; comissao: string }>(
    `WITH donos AS (
       SELECT DISTINCT ON (lower(c.codigo))
              lower(c.codigo) AS codigo,
              c.afiliado_id
         FROM afiliado_codigos c
        WHERE c.codigo IS NOT NULL AND btrim(c.codigo) <> ''
        ORDER BY lower(c.codigo), c.id
     )
     SELECT d.afiliado_id, COALESCE(v.comissao, 0) AS comissao
       FROM vendas v
       JOIN donos d ON d.codigo = lower(v.codigo)
      WHERE v.status = ANY($1::text[])
        AND v.codigo IS NOT NULL
        AND btrim(v.codigo) <> ''
        AND ${janela}
      ORDER BY v.criado_em ASC, v.pedido ASC`,
    params,
  );

  const linhas: LinhaCorrida[] = rows.map((r, i) => {
    const comissao = Number(r.comissao) || 0;
    return {
      afiliadoId: Number(r.afiliado_id),
      nome: r.nome,
      email: r.email,
      nomePublico: nomePublicoCorrida(r.nome),
      ativo: Boolean(r.ativo),
      vendas: Number(r.vendas) || 0,
      comissao,
      ritmo: ritmoProjetado(comissao, mes.diaDoMes, mes.diasNoMes),
      posicao: i + 1,
      acimaRayBan: comissao >= META_RAYBAN,
    };
  });

  const totalComissao = linhas.reduce((s, l) => s + l.comissao, 0);
  const primeiroMacbookId = primeiroABaterMeta(
    vendasCronologicas.map((v) => ({
      afiliadoId: Number(v.afiliado_id),
      comissao: Number(v.comissao) || 0,
    })),
  );

  return {
    mes,
    linhas,
    lider: linhas[0] ?? null,
    totalComissao,
    naDisputa: linhas.length,
    corteRayBan: indiceCorteRayBan(linhas.map((l) => l.comissao)),
    primeiroMacbookId,
    metaRayBan: META_RAYBAN,
    metaMacbook: META_MACBOOK,
  };
}
