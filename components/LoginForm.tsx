"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

import { MarcaCupula } from "@/components/MarcaCupula";
import { Alert, Button, FormField, Input } from "@/components/ui";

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
        <h1>
          <MarcaCupula variante="login" subtitulo="Manager" />
        </h1>
        <p className="sub">{papel === "admin" ? "Acesso administrativo" : "Painel do afiliado"}</p>
        <FormField label="E-mail" htmlFor="login-email" obrigatorio>
          <Input
            name="email"
            type="email"
            autoComplete="username"
            autoFocus
            disabled={enviando}
            invalido={Boolean(erro)}
          />
        </FormField>
        <FormField label="Senha" htmlFor="login-senha" obrigatorio>
          <Input
            name="senha"
            type="password"
            // A regra mínima também é checada no servidor; aqui só evita ida.
            minLength={8}
            autoComplete="current-password"
            disabled={enviando}
            invalido={Boolean(erro)}
          />
        </FormField>
        {erro && (
          <Alert tom="erro" papel="alert" className="mb-3">
            {erro}
          </Alert>
        )}
        <Button variante="primary" type="submit" larguraTotal carregando={enviando}>
          {enviando ? "Entrando…" : "Entrar"}
        </Button>
      </form>
    </div>
  );
}
