import { NextResponse, type NextRequest } from "next/server";
import { assistedIds } from "@/lib/comeback";
import { fail, saveFailed } from "@/lib/fail";
import { freshFor } from "@/lib/fresh";
import { getExerciseTemplates, getWorkouts, saveRoutine } from "@/lib/hevy";
import { isLang, MESSAGES } from "@/lib/i18n";
import { musclesWorked, sortWorkouts } from "@/lib/muscles";
import { GROUPS, MODES, planNext, RECENT, tipFor } from "@/lib/next";
import { sameOrigin } from "@/lib/origin";
import { COOKIES, cookieOptions } from "@/lib/session";

/** Guarda la próxima sesión en las rutinas de Hevy. Siempre en la misma, para no llenarlas. */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return fail("origin", 403);
  const token = request.cookies.get(COOKIES.access)?.value;
  if (!token) return fail("expired", 401);

  const { group, mode, unit, lang, tip, reset } = (await request.json().catch(() => null)) ?? {};
  if (!GROUPS.includes(group) || !MODES.includes(mode) || !["kg", "lb"].includes(unit)) return fail("invalid", 400);
  const t = MESSAGES[isLang(lang) ? lang : "en"];

  try {
    // El plan se calcula aquí de nuevo: nunca se guarda lo que mande el navegador.
    const [workouts, templates] = await Promise.all([getWorkouts(token, tip === true ? undefined : RECENT / 10), getExerciseTemplates(token)]);
    const { kinds } = sortWorkouts(workouts, templates);
    const data = { workouts, kinds, assisted: [...assistedIds(templates)], worked: musclesWorked(workouts, templates), fresh: freshFor(workouts, templates) };
    const now = Date.now();
    const plan = planNext(data, group, mode, unit, now, tip === true ? tipFor(data, group, mode, unit, now) : null, reset === true);
    if (!plan) return fail("invalid", 400);

    const id = await saveRoutine(token, request.cookies.get(COOKIES.next)?.value, {
      title: t.next.routineTitle(t.kinds[group as keyof typeof t.kinds]).slice(0, 100),
      notes: t.next.routineNotes,
      exercises: plan.exercises.map((e) => ({ exercise_template_id: e.exercise_template_id, superset_id: e.superset_id, rest_seconds: null, notes: null, sets: e.sets })),
    });
    const res = NextResponse.json({ ok: true });
    if (id) res.cookies.set(COOKIES.next, id, cookieOptions(60 * 60 * 24 * 365));
    return res;
  } catch (error) {
    return saveFailed(error);
  }
}
