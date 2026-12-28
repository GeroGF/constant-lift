import { NextResponse, type NextRequest } from "next/server";
import { fail, saveFailed } from "@/lib/fail";
import { assistedIds, CUTS, planComeback } from "@/lib/comeback";
import { getExerciseTemplates, getWorkout, getWorkouts, saveRoutine } from "@/lib/hevy";
import { learnGym } from "@/lib/gym";
import { isLang, MESSAGES } from "@/lib/i18n";
import { RECENT } from "@/lib/next";
import { sameOrigin } from "@/lib/origin";
import { COOKIES, cookieOptions } from "@/lib/session";

export async function POST(request: NextRequest) {
  // Solo se aceptan peticiones hechas desde la propia web.
  if (!sameOrigin(request)) return fail("origin", 403);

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
    const [workout, templates, history] = await Promise.all([getWorkout(token, workoutId), getExerciseTemplates(token), getWorkouts(token, RECENT / 10)]);
    const plan = planComeback(workout, cut, unit, assistedIds(templates), learnGym(history, unit));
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
    return saveFailed(error);
  }
}
