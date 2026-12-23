import { NextResponse } from "next/server";
import { authorizeUrl, getConfig } from "@/lib/hevy";
import { COOKIES, cookieOptions } from "@/lib/session";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  // El "state" demuestra que la respuesta de Hevy corresponde a este clic.
  const state = crypto.randomUUID();
  const url = authorizeUrl(state);
  if (!url || !getConfig()) return NextResponse.redirect(new URL("/?error=config", request.url));
  const res = NextResponse.redirect(url);
  res.cookies.set(COOKIES.state, state, cookieOptions(600));
  return res;
}
