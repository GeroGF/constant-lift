import { NextResponse, type NextRequest } from "next/server";
import { getConfig, refreshTokens } from "@/lib/hevy";
import { COOKIES, clearSession, saveSession } from "@/lib/session";

// El acceso de Hevy caduca pronto. Aquí se cambia por uno nuevo.
export async function GET(request: NextRequest) {
  const base = getConfig()?.redirectUri ?? request.url;
  const token = request.cookies.get(COOKIES.refresh)?.value;
  try {
    if (!token) throw new Error("no hay sesión");
    const tokens = await refreshTokens(token);
    const res = NextResponse.redirect(new URL("/", base));
    saveSession(res, tokens);
    return res;
  } catch (error) {
    console.error("No se pudo renovar la sesión:", (error as Error).message);
    const res = NextResponse.redirect(new URL("/?error=expired", base));
    clearSession(res);
    return res;
  }
}
