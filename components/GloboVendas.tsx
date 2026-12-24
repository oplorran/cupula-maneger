"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { MeshPhongMaterial } from "three";

import { centroidePais, nomePais } from "@/lib/paises-iso";
import type { MarcadorGlobo } from "@/lib/analise-pais";

const Globe = dynamic(() => import("react-globe.gl"), {
  ssr: false,
  loading: () => <div className="mx-auto aspect-square w-full max-w-[480px] animate-pulse rounded-full bg-chart-1/20" />,
});

type Props = {
  marcadores: MarcadorGlobo[];
  className?: string;
};

type PaisGeo = {
  properties?: { ISO_A2_EH?: string; ISO_A2?: string; ADMIN?: string; NAME?: string };
};

type Cores = {
  oceano: string;
  terra: string;
  venda: string;
  atmosfera: string;
};

function corDoToken(nome: string, fallback: string): string {
  const sonda = document.createElement("span");
  sonda.style.color = `var(${nome})`;
  document.body.appendChild(sonda);
  const computada = getComputedStyle(sonda).color;
  sonda.remove();
  const m = computada.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return fallback;
  return `#${[m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("")}`;
}

function lerCores(): Cores {
  return {
    oceano: corDoToken("--globe-ocean", "#1b3144"),
    terra: corDoToken("--globe-land", "#7d97ab"),
    venda: corDoToken("--globe-sale", "#f4f1ea"),
    atmosfera: corDoToken("--globe-atmosphere", "#1b3144"),
  };
}

export function GloboVendas({ marcadores, className }: Props) {
  const caixaRef = React.useRef<HTMLDivElement>(null);
  const globoRef = React.useRef<{ controls: () => { autoRotate: boolean; autoRotateSpeed: number } } | null>(null);
  const [lado, setLado] = React.useState(360);
  const [paises, setPaises] = React.useState<PaisGeo[]>([]);
  const [cores, setCores] = React.useState<Cores>({
    oceano: "#1b3144",
    terra: "#7d97ab",
    venda: "#f4f1ea",
    atmosfera: "#1b3144",
  });
  const material = React.useMemo(() => new MeshPhongMaterial({ color: cores.oceano }), [cores.oceano]);
  const [falhou, setFalhou] = React.useState(false);
  const [pausado, setPausado] = React.useState(false);

  React.useEffect(() => {
    const caixa = caixaRef.current;
    if (!caixa) return;
    const medir = () => {
      const largura = Math.floor(caixa.clientWidth);
      const desktop = window.matchMedia("(min-width: 1024px)").matches;
      setLado(Math.max(desktop ? 440 : 240, Math.min(480, largura)));
    };
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(caixa);
    return () => obs.disconnect();
  }, []);

  React.useEffect(() => {
    const atualizar = () => setCores(lerCores());
    atualizar();
    const tema = new MutationObserver(atualizar);
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    return () => tema.disconnect();
  }, []);

  React.useEffect(() => {
    let vivo = true;
    fetch("/geo/paises.geojson")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("geo"))))
      .then((dado: { features?: PaisGeo[] }) => {
        if (vivo) setPaises(Array.isArray(dado.features) ? dado.features : []);
      })
      .catch(() => {
        if (vivo) setFalhou(true);
      });
    return () => {
      vivo = false;
    };
  }, []);

  React.useEffect(() => {
    const movimento = window.matchMedia("(prefers-reduced-motion: reduce)");
    const aplicar = () => {
      const controles = globoRef.current?.controls();
      if (!controles) return;
      controles.autoRotate = !movimento.matches && !pausado;
      controles.autoRotateSpeed = 0.55;
    };
    aplicar();
    movimento.addEventListener("change", aplicar);
    return () => movimento.removeEventListener("change", aplicar);
  }, [pausado, paises.length, lado]);

  const pontos = marcadores.flatMap((m) => {
    const centro = centroidePais(m.iso);
    if (!centro) return [];
    return [{
      lat: centro[0],
      lng: centro[1],
      iso: m.iso,
      nome: nomePais(m.iso),
      valor: m.valor,
      vendas: m.vendas,
    }];
  });
  const maior = Math.max(...pontos.map((p) => p.valor), 1);

  if (falhou) {
    return (
      <p className="m-0 text-sm text-muted-foreground">
        O globo não carregou neste navegador. A lista de países ao lado continua válida.
      </p>
    );
  }

  return (
    <div
      ref={caixaRef}
      className={`${className ?? ""} outline-none focus-visible:ring-2 focus-visible:ring-selected`.trim()}
      tabIndex={0}
      role="button"
      aria-pressed={pausado}
      aria-label={pausado ? "Retomar rotação do globo" : "Pausar rotação do globo"}
      onKeyDown={(evento) => {
        if (evento.key === "Enter" || evento.key === " ") {
          evento.preventDefault();
          setPausado((v) => !v);
        }
      }}
      onClick={() => setPausado((v) => !v)}
    >
      <Globe
        ref={globoRef as never}
        width={lado}
        height={lado}
        backgroundColor="rgba(0,0,0,0)"
        globeMaterial={material}
        showAtmosphere
        atmosphereColor={cores.atmosfera}
        atmosphereAltitude={0.14}
        hexPolygonsData={paises}
        hexPolygonGeoJsonGeometry="geometry"
        hexPolygonResolution={3}
        hexPolygonMargin={0.35}
        hexPolygonColor={() => cores.terra}
        hexPolygonLabel={(d: object) => {
          const pais = d as PaisGeo;
          return pais.properties?.ADMIN || pais.properties?.NAME || "";
        }}
        pointsData={pontos}
        pointLat="lat"
        pointLng="lng"
        pointAltitude={(d: object) => 0.04 + (((d as { valor: number }).valor || 0) / maior) * 0.18}
        pointRadius={0.45}
        pointColor={() => cores.venda}
        pointLabel={(d: object) => {
          const ponto = d as { nome: string; vendas: number };
          return `${ponto.nome}: ${ponto.vendas} venda(s)`;
        }}
        onGlobeReady={() => {
          const controles = globoRef.current?.controls();
          if (!controles) return;
          const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          controles.autoRotate = !reduzido && !pausado;
          controles.autoRotateSpeed = 0.55;
        }}
      />
    </div>
  );
}
