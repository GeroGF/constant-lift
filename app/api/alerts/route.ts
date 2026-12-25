import { NextResponse, type NextRequest } from "next/server";
import { isTimeZone } from "@/lib/alerts/decide";
import { LimitError, sendMail } from "@/lib/alerts/send";
import { alertsEnabled, changeEmail, create, findByCookie, readState, remove, saveState } from "@/lib/alerts/store";
import { getWorkoutDates, HevyError } from "@/lib/hevy";
import { isLang } from "@/lib/i18n";
import { sameOrigin } from "@/lib/origin";
import { COOKIES, cookieOptions } from "@/lib/session";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const MONTH = 60 * 60 * 24 * 30;

async function readBody(request: NextRequest) {
  if (Number(request.headers.get("content-length") ?? 0) > 100_000) return null;
  const body = await request.json().catch(() => null);
  return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
}

const details = (body: Record<string, unknown>) => ({
  ...readState(body),
  lang: isLang(body.lang) ? body.lang : ("en" as const),
  tz: isTimeZone(body.tz) ? body.tz : "UTC",
});

/** Activar los avisos, o cambiar el correo. */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request) || !alertsEnabled()) return fail("origin", 403);
  const body = await readBody(request);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!body || email.length > 254 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(email)) return fail("invalid", 400);

  try {
    const data = { ...details(body), email };
    const existing = await findByCookie(request.cookies.get(COOKIES.alerts)?.value);
    if (existing) {
      await changeEmail(existing.id, email);
      await saveState(existing.id, data);
      if (existing.confirmed && existing.email === email) return NextResponse.json({ state: "on", email });
      await sendMail({ id: existing.id, email, lang: data.lang }, { kind: "confirm" });
      return NextResponse.json({ state: "pending", email });
    }

    const access = request.cookies.get(COOKIES.access)?.value;
    const refresh = request.cookies.get(COOKIES.refresh)?.value;
    if (!access || !refresh) return fail("expired", 401);
    // Las cookies se pueden inventar: antes de enviar nada, Hevy tiene que reconocerlas.
    await getWorkoutDates(access, 1);

    const { id, cookie } = await create(data, request.cookies.get(COOKIES.username)?.value, refresh);
    try {
      await sendMail({ id, email, lang: data.lang }, { kind: "confirm" });
    } catch (error) {
      await remove(id);
      throw error;
    }
    const res = NextResponse.json({ state: "pending", email });
    // Desde ahora el permiso de Hevy vive cifrado en la base de datos, en un solo sitio.
    res.cookies.set(COOKIES.alerts, cookie, cookieOptions(MONTH * 12));
    res.cookies.delete(COOKIES.refresh);
    return res;
  } catch (error) {
    if (error instanceof LimitError) return fail("limit", 429);
    if (error instanceof HevyError && error.status === 401) return fail("expired", 401);
    console.error("No se pudieron activar los avisos:", (error as Error).message);
    return fail("failed", 502);
  }
}

/** Guarda fase, vacaciones y lesión, para que los correos las tengan en cuenta. */
export async function PUT(request: NextRequest) {
  if (!sameOrigin(request)) return fail("origin", 403);
  const body = await readBody(request);
  const sub = await findByCookie(request.cookies.get(COOKIES.alerts)?.value);
  if (!body || !sub) return fail("invalid", 400);
  await saveState(sub.id, details(body));
  return NextResponse.json({ ok: true });
}

/** Apagar los avisos y borrar lo guardado, sin cerrar la sesión. */
export async function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return fail("origin", 403);
  const sub = await findByCookie(request.cookies.get(COOKIES.alerts)?.value);
  const refresh = sub && (await remove(sub.id));
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(COOKIES.alerts);
  if (refresh) res.cookies.set(COOKIES.refresh, refresh, cookieOptions(MONTH));
  return res;
}
