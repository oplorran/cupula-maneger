"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { Alert, Button, CampoData } from "@/components/ui";
import {
  detectarPreset,
  mensagemErroPeriodo,
  periodoDoPreset,
  TETO_DIAS,
  diasEntre,
  type PeriodoVendas,
  type PresetPeriodo,
} from "@/lib/periodo-vendas";
import { dataIsoValida } from "@/lib/filtro-vendas";
import { diaCivilNoFuso } from "@/lib/analise-pais";

const PRESETS: { id: Exclude<PresetPeriodo, "personalizado">; rotulo: string }[] = [
  { id: "hoje", rotulo: "Hoje" },
  { id: "7", rotulo: "7 dias" },
  { id: "30", rotulo: "30 dias" },
  { id: "mes", rotulo: "Este mês" },
];

export function SeletorPeriodo({
  periodo,
  erro,
}: {
  periodo: PeriodoVendas;
  erro?: string;
}) {
  const router = useRouter();
  const caminho = usePathname();
  const hoje = diaCivilNoFuso(new Date());
  const [de, setDe] = useState(periodo.de);
  const [ate, setAte] = useState(periodo.ate);
  const [aviso, setAviso] = useState(erro || "");
  const preset = useMemo(() => detectarPreset(periodo.de, periodo.ate), [periodo.de, periodo.ate]);
  const [personalizadoAberto, setPersonalizadoAberto] = useState(preset === "personalizado");
  const personalizado = preset === "personalizado" || personalizadoAberto;

  function ir(deNovo: string, ateNovo: string) {
    const u = new URLSearchParams();
    u.set("de", deNovo);
    u.set("ate", ateNovo);
    router.replace(`${caminho}?${u.toString()}`);
  }

  function aplicarPreset(id: Exclude<PresetPeriodo, "personalizado">) {
    const p = periodoDoPreset(id);
    setDe(p.de);
    setAte(p.ate);
    setAviso("");
    setPersonalizadoAberto(false);
    ir(p.de, p.ate);
  }

  function aplicarPersonalizado() {
    if (!dataIsoValida(de) || !dataIsoValida(ate)) {
      setAviso(mensagemErroPeriodo("data_invalida"));
      return;
    }
    if (de > ate) {
      setAviso(mensagemErroPeriodo("intervalo_invalido"));
      return;
    }
    if (ate > hoje) {
      setAviso(mensagemErroPeriodo("data_futura"));
      return;
    }
    if (diasEntre(de, ate) > TETO_DIAS) {
      setAviso(mensagemErroPeriodo("periodo_longo"));
      return;
    }
    setAviso("");
    ir(de, ate);
  }

  return (
    <div className="mb-6 grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Período">
          {PRESETS.map((item) => (
            <Button
              key={item.id}
              type="button"
              tamanho="sm"
              variante={preset === item.id && !personalizadoAberto ? "selected" : "secondary"}
              aria-pressed={preset === item.id && !personalizadoAberto}
              onClick={() => aplicarPreset(item.id)}
            >
              {item.rotulo}
            </Button>
          ))}
          <Button
            type="button"
            tamanho="sm"
            variante={personalizado ? "selected" : "secondary"}
            aria-pressed={personalizado}
            onClick={() => {
              setAviso("");
              setPersonalizadoAberto(true);
            }}
          >
            Personalizado
          </Button>
        </div>
        <p className="m-0 text-sm text-muted-foreground">
          {periodo.rotulo} · {periodo.comparacao}
        </p>
      </div>
      {personalizado ? (
        <div className="flex flex-wrap items-end gap-3">
          <CampoData id="periodo-de" rotulo="Data inicial" valor={de} aoMudar={setDe} max={ate || hoje} invalido={Boolean(aviso)} />
          <CampoData id="periodo-ate" rotulo="Data final" valor={ate} aoMudar={setAte} min={de || undefined} max={hoje} invalido={Boolean(aviso)} />
          <Button type="button" tamanho="sm" variante="primary" onClick={aplicarPersonalizado}>
            Aplicar
          </Button>
        </div>
      ) : null}
      {aviso ? (
        <Alert tom="erro" papel="alert">
          {aviso}
        </Alert>
      ) : null}
    </div>
  );
}
