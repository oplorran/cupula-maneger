import { NextResponse } from "next/server";
import { encerrarSessao, idDoCookie, nomeCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  const id = await idDoCookie("admin");
  await encerrarSessao(id).catch(() => {});
  const res = NextResponse.json({ ok: true });
  res.cookies.set(nomeCookie("admin"), "", { maxAge: 0, path: "/" });
  return res;
}
