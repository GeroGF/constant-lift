import { NextResponse, type NextRequest } from "next/server";
import { findByCookie, remove } from "@/lib/alerts/store";
import { getConfig } from "@/lib/hevy";
import { clearSession, COOKIES } from "@/lib/session";

/** Desconectar también apaga los avisos y borra lo guardado. */
export async function POST(request: NextRequest) {
  const res = NextResponse.redirect(new URL("/", getConfig()?.redirectUri ?? request.url), 303);
  clearSession(res);
  res.cookies.delete(COOKIES.alerts);
  try {
    const sub = await findByCookie(request.cookies.get(COOKIES.alerts)?.value);
    if (sub) await remove(sub.id);
  } catch (error) {
    console.error("No se pudieron borrar los avisos:", (error as Error).message);
  }
  return res;
}
