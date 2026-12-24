"use client";

import { useState } from "react";

type MarcaCupulaProps = {
  variante: "login" | "painel";
  subtitulo?: string;
};

/**
 * Wordmark da Cúpula. A sidebar é sempre escura, então o painel usa a arte
 * clara. O login acompanha o tema: tinta escura no claro, clara no escuro.
 * Se o arquivo falhar, o texto “Cúpula” permanece visível.
 */
export function MarcaCupula({ variante, subtitulo }: MarcaCupulaProps) {
  const [falhou, setFalhou] = useState(false);

  if (falhou) {
    return (
      <>
        <span className={variante === "login" ? "marca-login" : "marca-fallback"}>Cúpula</span>
        {subtitulo ? <small>{subtitulo}</small> : null}
      </>
    );
  }

  if (variante === "painel") {
    return (
      <>
        {/* arquivo estático em /public; next/image não acrescenta nada aqui */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="marca-img marca-img-painel"
          src="/marca/logo-cupula-mark.png"
          alt="A Cúpula"
          width={1349}
          height={220}
          onError={() => setFalhou(true)}
        />
        {subtitulo ? <small>{subtitulo}</small> : null}
      </>
    );
  }

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="marca-img marca-img-login marca-img-clara"
        src="/marca/logo-cupula-mark-dark.png"
        alt="A Cúpula"
        width={1382}
        height={231}
        onError={() => setFalhou(true)}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="marca-img marca-img-login marca-img-escura"
        src="/marca/logo-cupula-mark.png"
        alt="A Cúpula"
        width={1349}
        height={220}
        onError={() => setFalhou(true)}
      />
      {subtitulo ? <span className="kicker-login">{subtitulo}</span> : null}
    </>
  );
}
