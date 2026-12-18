"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function LoginForm({ papel }: { papel: "admin" | "afiliado" }) {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const destino = papel === "admin" ? "/admin" : "/afiliado";
  const endpoint = papel === "admin" ? "/api/admin/login" : "/api/afiliado/login";

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    const dados = new FormData(e.currentTarget);
    try {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: dados.get("email"), senha: dados.get("senha") }),
      });
      const d = await r.json().catch(() => ({}));

      // O servidor é a autoridade: sem `r.ok` o formulário ia para o painel e o
      // layout devolvia para o login, sem explicar nada.
      if (!r.ok) {
        if (r.status === 429) {
          const seg = Number(d.esperarSegundos || 0);
          setErro(`Muitas tentativas. Aguarde ${seg > 60 ? `${Math.ceil(seg / 60)} min` : `${seg || 60} s`}.`);
        } else if (d.error === "banco") {
          setErro("O banco não respondeu. Tente de novo em instantes.");
        } else if (r.status === 400) {
          setErro("Preencha e-mail e senha.");
        } else {
          const restantes = Number(d.restantes);
          setErro(
            Number.isFinite(restantes) && restantes > 0
              ? `E-mail ou senha não conferem. Restam ${restantes} tentativa${restantes > 1 ? "s" : ""}.`
              : "E-mail ou senha não conferem.",
          );
        }
        return;
      }
      router.push(destino);
      router.refresh();
    } catch {
      setErro("Sem conexão com o servidor. Confira a rede.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="login-box">
      <form className="login-card" onSubmit={enviar} aria-busy={enviando}>
        <h1>Cúpula Manager</h1>
        <p className="sub">{papel === "admin" ? "Acesso administrativo" : "Painel do afiliado"}</p>
        <label className="campo">
          E-mail
          <input
            name="email"
            type="email"
            required
            autoComplete="username"
            autoFocus
            disabled={enviando}
            aria-invalid={Boolean(erro)}
            aria-describedby={erro ? "erro-login" : undefined}
          />
        </label>
        <label className="campo">
          Senha
          <input
            name="senha"
            type="password"
            required
            // A regra mínima também é checada no servidor; aqui só evita ida.
            minLength={8}
            autoComplete="current-password"
            disabled={enviando}
            aria-invalid={Boolean(erro)}
            aria-describedby={erro ? "erro-login" : undefined}
          />
        </label>
        {erro && (
          <p className="alerta erro" role="alert" id="erro-login">
            {erro}
          </p>
        )}
        <button className="btn ok" type="submit" disabled={enviando} aria-busy={enviando}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </div>
  );
}
