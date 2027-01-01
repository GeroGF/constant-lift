import { NextResponse, type NextRequest } from "next/server";
import { isTimeZone } from "@/lib/alerts/decide";
import { GoneError, PushError, readTarget, sendPush } from "@/lib/alerts/push";
import { LimitError, sendMail } from "@/lib/alerts/send";
import { alertsEnabled, changeEmail, create, findByCookie, mailEnabled, pause, readState, remove, saveState, setPush, setReady } from "@/lib/alerts/store";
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
  unit: body.unit === "lb" ? ("lb" as const) : ("kg" as const),
  tz: isTimeZone(body.tz) ? body.tz : "UTC",
});

/** Un código corto para saber qué falló, sin enseñar nada privado. */
function errorCode(error: unknown) {
  if (error instanceof PushError) return error.message;
  if (error instanceof GoneError) return "push 410";
  if (error instanceof HevyError) return `hevy ${error.status}`;
  const code = (error as { code?: unknown }).code;
  return `server ${typeof code === "string" && /^\w{1,40}$/.test(code) ? code : (error as Error).name}`;
}

/** Activar los avisos en este dispositivo o, si se prefiere, por correo. */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request) || !alertsEnabled()) return fail("origin", 403);
  const body = await readBody(request);
  const push = readTarget(body?.push);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const goodEmail = mailEnabled() && email.length <= 254 && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(email);
  if (!body || (!push && !goodEmail)) return fail("invalid", 400);

  /** Guarda el canal y manda el primer mensaje, que demuestra que funciona. */
  async function activate(id: string, already: boolean) {
    const lang = details(body!).lang;
    if (push) {
      await setPush(id, push);
      await sendPush({ id, lang, push }, { kind: "welcome" });
      return { push: true, pausedUntil: null };
    }
    if (!already) await sendMail({ id, email, lang }, { kind: "confirm" });
    return { email, confirmed: already };
  }

  try {
    const data = details(body);
    const existing = await findByCookie(request.cookies.get(COOKIES.alerts)?.value);
    if (existing) {
      if (!push) await changeEmail(existing.id, email);
      await saveState(existing.id, data);
      return NextResponse.json(await activate(existing.id, existing.confirmed && existing.email === email));
    }

    const access = request.cookies.get(COOKIES.access)?.value;
    const refresh = request.cookies.get(COOKIES.refresh)?.value;
    if (!access || !refresh) return fail("expired", 401);
    // Las cookies se pueden inventar: antes de enviar nada, Hevy tiene que reconocerlas.
    await getWorkoutDates(access, 1);

    const { id, cookie } = await create({ ...data, email: push ? undefined : email }, request.cookies.get(COOKIES.username)?.value, request.cookies.get(COOKIES.user)?.value, refresh);
    let state;
    try {
      state = await activate(id, false);
    } catch (error) {
      await remove(id);
      throw error;
    }
    const res = NextResponse.json(state);
    // Desde ahora el permiso de Hevy vive cifrado en la base de datos, en un solo sitio.
    res.cookies.set(COOKIES.alerts, cookie, cookieOptions(MONTH * 12));
    res.cookies.delete(COOKIES.refresh);
    return res;
  } catch (error) {
    if (error instanceof LimitError) return fail("limit", 429);
    if (error instanceof HevyError && error.status === 401) return fail("expired", 401);
    console.error("No se pudieron activar los avisos:", (error as Error).message);
    return NextResponse.json({ error: "failed", detail: errorCode(error) }, { status: 502 });
  }
}

/** Pausar un mes o reanudar, y dejar o no la sesión fácil en Hevy. */
export async function PATCH(request: NextRequest) {
  if (!sameOrigin(request)) return fail("origin", 403);
  const body = await readBody(request);
  const sub = await findByCookie(request.cookies.get(COOKIES.alerts)?.value);
  if (sub && typeof body?.ready === "boolean") {
    await setReady(sub.id, body.ready, details(body).unit);
    return NextResponse.json({ ready: body.ready, readyProblem: null });
  }
  if (!sub || typeof body?.pause !== "boolean") return fail("invalid", 400);
  const until = body.pause ? new Date(Date.now() + MONTH * 1000) : null;
  await pause(sub.id, until);
  return NextResponse.json({ pausedUntil: until });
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
  const res = NextResponse.json({ ok: true, found: sub !== null });
  res.cookies.delete(COOKIES.alerts);
  if (refresh) res.cookies.set(COOKIES.refresh, refresh, cookieOptions(MONTH));
  return res;
}
