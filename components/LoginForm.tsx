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
    const r = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: dados.get("email"), senha: dados.get("senha") }),
    });
    const d = await r.json().catch(() => ({}));
    setEnviando(false);
    if (!r.ok) {
      setErro(d.error === "banco" ? "O banco não respondeu. Tente de novo em instantes." : "E-mail ou senha não conferem.");
      return;
    }
    router.push(destino);
    router.refresh();
  }

  return (
    <div className="login-box">
      <form className="login-card" onSubmit={enviar}>
        <h1>Cúpula Manager</h1>
        <p className="sub">{papel === "admin" ? "Acesso administrativo" : "Painel do afiliado"}</p>
        <label className="campo">
          E-mail
          <input name="email" type="email" required autoComplete="username" />
        </label>
        <label className="campo">
          Senha
          <input name="senha" type="password" required autoComplete="current-password" />
        </label>
        {erro && <p className="alerta erro">{erro}</p>}
        <button className="btn ok" type="submit" disabled={enviando}>
          {enviando ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </div>
  );
}
