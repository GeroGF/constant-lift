import type { NextResponse } from "next/server";
import type { HevyTokens } from "./hevy";

export const COOKIES = {
  access: "cb_access",
  refresh: "cb_refresh",
  username: "cb_username",
  user: "cb_user",
  state: "cb_state",
  routine: "cb_routine",
  next: "cb_next",
  alerts: "cb_alerts",
} as const;

// httpOnly: el JavaScript de la página no puede leer los tokens.
export const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production" && !process.env.HEVY_REDIRECT_URI?.startsWith("http://localhost"),
  sameSite: "lax" as const,
  path: "/",
  maxAge,
});

/** Caduca un minuto antes que el acceso real, para renovarlo a tiempo. */
export function accessCookie(res: NextResponse, token: string, seconds: number) {
  res.cookies.set(COOKIES.access, token, cookieOptions(Math.max(seconds - 60, 60)));
}

export function saveSession(res: NextResponse, tokens: HevyTokens) {
  accessCookie(res, tokens.access_token, tokens.expires_in);
  res.cookies.set(COOKIES.refresh, tokens.refresh_token, cookieOptions(60 * 60 * 24 * 30));
  if (tokens.username) {
    res.cookies.set(COOKIES.username, tokens.username, cookieOptions(60 * 60 * 24 * 30));
  }
  if (tokens.user_id) res.cookies.set(COOKIES.user, tokens.user_id, cookieOptions(60 * 60 * 24 * 30));
}

export function clearSession(res: NextResponse) {
  res.cookies.delete(COOKIES.access);
  res.cookies.delete(COOKIES.refresh);
  res.cookies.delete(COOKIES.username);
  res.cookies.delete(COOKIES.user);
  res.cookies.delete(COOKIES.routine);
  res.cookies.delete(COOKIES.next);
}
