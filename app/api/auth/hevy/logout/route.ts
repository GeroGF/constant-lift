import { NextResponse } from "next/server";
import { getConfig } from "@/lib/hevy";
import { clearSession } from "@/lib/session";

export function POST(request: Request) {
  const res = NextResponse.redirect(new URL("/", getConfig()?.redirectUri ?? request.url), 303);
  clearSession(res);
  return res;
}
