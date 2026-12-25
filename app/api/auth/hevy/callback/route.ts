import { NextResponse, type NextRequest } from "next/server";
import { findByCookie, saveTokens } from "@/lib/alerts/store";
import { exchangeCode, getConfig } from "@/lib/hevy";
import { COOKIES, saveSession } from "@/lib/session";

export async function GET(request: NextRequest) {
  const base = getConfig()?.redirectUri ?? request.url;
  const back = (error?: string) => {
    const res = NextResponse.redirect(new URL(error ? `/?error=${error}` : "/", base));
    res.cookies.delete(COOKIES.state);
    return res;
  };

  const params = request.nextUrl.searchParams;
  const state = params.get("state");
  if (!state || state !== request.cookies.get(COOKIES.state)?.value) return back("state");

  const code = params.get("code");
  if (!code) return back("denied");

  try {
    const tokens = await exchangeCode(code);
    const res = back();
    saveSession(res, tokens);
    // Si es la misma cuenta que tenía los avisos, el permiso nuevo va con ellos.
    const sub = await findByCookie(request.cookies.get(COOKIES.alerts)?.value).catch(() => null);
    if (sub && sub.username && sub.username === tokens.username) {
      await saveTokens(sub.id, tokens);
      res.cookies.delete(COOKIES.refresh);
    } else {
      res.cookies.delete(COOKIES.alerts);
    }
    return res;
  } catch (error) {
    console.error("No se pudo conectar con Hevy:", (error as Error).message);
    return back("token");
  }
}
