export function dominioAtivoNaCupula(status: string) {
  const s = String(status || "").trim().toLowerCase();
  return s === "active" || s === "ativo";
}
