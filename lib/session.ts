import type { NextResponse } from "next/server";
import type { HevyTokens } from "./hevy";

export const COOKIES = {
  access: "cb_access",
  refresh: "cb_refresh",
  username: "cb_username",
  state: "cb_state",
  routine: "cb_routine",
} as const;

// httpOnly: el JavaScript de la página no puede leer los tokens.
export const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production" && !process.env.HEVY_REDIRECT_URI?.startsWith("http://localhost"),
  sameSite: "lax" as const,
  path: "/",
  maxAge,
});

export function saveSession(res: NextResponse, tokens: HevyTokens) {
  // Caduca un minuto antes que el token real, para renovarlo a tiempo.
  res.cookies.set(COOKIES.access, tokens.access_token, cookieOptions(Math.max(tokens.expires_in - 60, 60)));
  res.cookies.set(COOKIES.refresh, tokens.refresh_token, cookieOptions(60 * 60 * 24 * 30));
  if (tokens.username) {
    res.cookies.set(COOKIES.username, tokens.username, cookieOptions(60 * 60 * 24 * 30));
  }
}

export function clearSession(res: NextResponse) {
  res.cookies.delete(COOKIES.access);
  res.cookies.delete(COOKIES.refresh);
  res.cookies.delete(COOKIES.username);
  res.cookies.delete(COOKIES.routine);
}
