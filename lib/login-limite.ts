/**
 * Freio de tentativas de login, em memória do processo.
 *
 * Sem isso, o login era só `conferirSenha`: `scrypt` custa ~60 ms, mas com
 * requisições paralelas é possível testar centenas de senhas por minuto, e a
 * regra de senha mínima existia apenas no navegador.
 *
 * Em memória é suficiente porque instância única; reinício do processo zera os
 * contadores (aceitável: o freio é contra rajada, não contra ataque eterno).
 * Se um dia houver mais de uma instância, isso vira tabela.
 *
 * Janela curta de propósito: 15 min punia quem erra a senha de manhã; 5 min
 * ainda inviabiliza força bruta e devolve o acesso no mesmo cafezinho.
 */

type Registro = { falhas: number; ate: number };

const janela = 5 * 60 * 1000;
const tetoLivre = 5;
const registros = new Map<string, Registro>();
let ultimaLimpeza = 0;

function chave(email: string, ip: string) {
  return `${email.toLowerCase()}|${ip}`;
}

function limpar(agora: number) {
  // Poda só de vez em quando: o mapa é pequeno e varrer a cada login é pior.
  if (agora - ultimaLimpeza < 60_000) return;
  ultimaLimpeza = agora;
  for (const [k, r] of registros) if (r.ate < agora) registros.delete(k);
}

export type EstadoLimite = { bloqueado: boolean; restantes: number; esperarSegundos: number };

export function conferirLimite(email: string, ip: string): EstadoLimite {
  const agora = Date.now();
  limpar(agora);
  const r = registros.get(chave(email, ip));
  if (!r || r.ate < agora) return { bloqueado: false, restantes: tetoLivre, esperarSegundos: 0 };
  if (r.falhas >= tetoLivre) {
    return { bloqueado: true, restantes: 0, esperarSegundos: Math.ceil((r.ate - agora) / 1000) };
  }
  return { bloqueado: false, restantes: tetoLivre - r.falhas, esperarSegundos: 0 };
}

export function registrarFalha(email: string, ip: string): void {
  const agora = Date.now();
  const k = chave(email, ip);
  const atual = registros.get(k);
  const base = atual && atual.ate >= agora ? atual.falhas : 0;
  registros.set(k, { falhas: base + 1, ate: agora + janela });
}

export function limparLimite(email: string, ip: string): void {
  registros.delete(chave(email, ip));
}

/** IP do cliente atrás do túnel/proxy. */
export function ipDaRequisicao(req: Request): string {
  return (
    (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
    req.headers.get("cf-connecting-ip") ||
    "local"
  );
}
