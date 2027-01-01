import { NextResponse, type NextRequest } from "next/server";
import { fail, saveFailed } from "@/lib/fail";
import { findByCookie, setEasy } from "@/lib/alerts/store";
import { CUTS } from "@/lib/comeback";
import { saveEasy, type EasySaved } from "@/lib/easy";
import { getExerciseTemplates, getWorkout, getWorkouts } from "@/lib/hevy";
import { isLang } from "@/lib/i18n";
import { sortWorkouts } from "@/lib/muscles";
import { RECENT } from "@/lib/next";
import { sameOrigin } from "@/lib/origin";
import { COOKIES, cookieOptions } from "@/lib/session";

/** Con avisos, se apunta para que la página y el aviso diario sepan que ya está guardada. */
async function remember(cookie: string | undefined, easy: EasySaved) {
  try {
    const sub = await findByCookie(cookie);
    if (sub) await setEasy(sub.id, easy);
  } catch (error) {
    console.error("No se pudo apuntar la sesión guardada:", (error as Error).message);
  }
}

export async function POST(request: NextRequest) {
  // Solo se aceptan peticiones hechas desde la propia web.
  if (!sameOrigin(request)) return fail("origin", 403);

  const token = request.cookies.get(COOKIES.access)?.value;
  if (!token) return fail("expired", 401);

  const body = await request.json().catch(() => null);
  const { workoutId, cut, unit, lang } = body ?? {};
  const language = isLang(lang) ? lang : "en";
  if (typeof workoutId !== "string" || !/^[\w-]{1,64}$/.test(workoutId) || !CUTS.includes(cut) || !["kg", "lb"].includes(unit)) {
    return fail("invalid", 400);
  }

  try {
    // El plan se calcula aquí de nuevo: nunca se guarda lo que mande el navegador.
    const [workout, templates, history] = await Promise.all([getWorkout(token, workoutId), getExerciseTemplates(token), getWorkouts(token, RECENT / 10)]);
    const saved = await saveEasy(token, request.cookies.get(COOKIES.routine)?.value, language, { workout, cut, unit, templates, history });
    if (!saved) return fail("invalid", 400);
    await remember(request.cookies.get(COOKIES.alerts)?.value, {
      after: history[0]?.start_time ?? "", workout: workoutId, cut, unit, title: saved.title, routine: saved.id ?? null, auto: false,
      kind: sortWorkouts([workout], templates).kinds[workout.id] ?? "mixed",
    });
    const res = NextResponse.json({ ok: true });
    if (saved.id) res.cookies.set(COOKIES.routine, saved.id, cookieOptions(60 * 60 * 24 * 365));
    return res;
  } catch (error) {
    return saveFailed(error);
  }
}
