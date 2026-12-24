import { NextResponse, type NextRequest } from "next/server";
import { assistedIds, CUTS, planComeback } from "@/lib/comeback";
import { getConfig, getExerciseTemplates, getWorkout, HevyError, saveRoutine } from "@/lib/hevy";
import { isLang, MESSAGES } from "@/lib/i18n";
import { COOKIES, cookieOptions } from "@/lib/session";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: NextRequest) {
  // Solo se aceptan peticiones hechas desde la propia web.
  const config = getConfig();
  if (!config || request.headers.get("origin") !== new URL(config.redirectUri).origin) return fail("origin", 403);

  const token = request.cookies.get(COOKIES.access)?.value;
  if (!token) return fail("expired", 401);

  const body = await request.json().catch(() => null);
  const { workoutId, cut, unit, lang } = body ?? {};
  const text = MESSAGES[isLang(lang) ? lang : "en"].session;
  if (typeof workoutId !== "string" || !/^[\w-]{1,64}$/.test(workoutId) || !CUTS.includes(cut) || !["kg", "lb"].includes(unit)) {
    return fail("invalid", 400);
  }

  try {
    // El plan se calcula aquí de nuevo: nunca se guarda lo que mande el navegador.
    const [workout, templates] = await Promise.all([getWorkout(token, workoutId), getExerciseTemplates(token)]);
    const plan = planComeback(workout, cut, unit, assistedIds(templates));
    if (plan.length === 0) return fail("invalid", 400);

    const id = await saveRoutine(token, request.cookies.get(COOKIES.routine)?.value, {
      title: text.routineTitle(workout.title).slice(0, 100),
      notes: text.routineNotes(cut),
      exercises: plan.map((e) => ({
        exercise_template_id: e.exercise_template_id,
        superset_id: e.superset_id,
        rest_seconds: null,
        notes: null,
        sets: e.sets,
      })),
    });
    const res = NextResponse.json({ ok: true });
    if (id) res.cookies.set(COOKIES.routine, id, cookieOptions(60 * 60 * 24 * 365));
    return res;
  } catch (error) {
    console.error("No se pudo guardar la sesión:", (error as Error).message);
    if (error instanceof HevyError) {
      if (error.status === 401) return fail("expired", 401);
      if (error.code === "routine-limit-exceeded") return fail("limit", 409);
      if (error.status === 403) return fail("scope", 403);
    }
    return fail("hevy", 502);
  }
}
