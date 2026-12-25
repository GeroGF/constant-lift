import { NextResponse, type NextRequest } from "next/server";
import { findByCookie, freshAccess } from "@/lib/alerts/store";
import { getConfig, refreshTokens } from "@/lib/hevy";
import { isOpen } from "@/lib/open";
import { accessCookie, COOKIES, cookieOptions, clearSession, saveSession } from "@/lib/session";

// El acceso de Hevy caduca pronto. Aquí se cambia por uno nuevo.
export async function GET(request: NextRequest) {
  const base = getConfig()?.redirectUri ?? request.url;
  const open = request.nextUrl.searchParams.get("open");
  const home = new URL(isOpen(open) ? `/?open=${open}` : "/", base);
  try {
    // Con los avisos activados, el permiso está en la base de datos y no en una cookie.
    const sub = await findByCookie(request.cookies.get(COOKIES.alerts)?.value);
    if (sub) {
      const { token, seconds } = await freshAccess(sub.id);
      const res = NextResponse.redirect(home);
      accessCookie(res, token, seconds);
      if (sub.username) res.cookies.set(COOKIES.username, sub.username, cookieOptions(60 * 60 * 24 * 30));
      return res;
    }
    const token = request.cookies.get(COOKIES.refresh)?.value;
    if (!token) throw new Error("no hay sesión");
    const res = NextResponse.redirect(home);
    saveSession(res, await refreshTokens(token));
    return res;
  } catch (error) {
    console.error("No se pudo renovar la sesión:", (error as Error).message);
    const res = NextResponse.redirect(new URL("/?error=expired", base));
    // La cookie de avisos se queda: al volver a conectar, siguen donde estaban.
    clearSession(res);
    return res;
  }
}
