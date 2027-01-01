import { NextResponse, type NextRequest } from "next/server";
import { findByCookie, freshAccess, LostError } from "@/lib/alerts/store";
import { getConfig, HevyError, refreshTokens } from "@/lib/hevy";
import { isOpen } from "@/lib/open";
import { accessCookie, COOKIES, cookieOptions, saveSession } from "@/lib/session";

class NoSession extends Error {}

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
    if (!token) throw new NoSession("no hay sesión");
    const res = NextResponse.redirect(home);
    saveSession(res, await refreshTokens(token));
    return res;
  } catch (error) {
    console.error("No se pudo renovar la sesión:", (error as Error).message);
    // Solo ha terminado si Hevy rechaza el permiso. Si es un fallo de la red, basta con volver a probar.
    const over = error instanceof LostError || error instanceof NoSession || (error instanceof HevyError && [400, 401].includes(error.status));
    // No se borra nada: con dos pestañas a la vez, la otra puede acabar de renovarlo.
    return NextResponse.redirect(new URL(over ? "/?error=expired" : "/?error=down", base));
  }
}
