import { NextResponse, type NextRequest } from "next/server";
import { build, readEdits } from "@/lib/builder";
import { assistedIds, forHevy } from "@/lib/comeback";
import { isNextTitle } from "@/lib/easy";
import { fail, saveFailed } from "@/lib/fail";
import { freshFor } from "@/lib/fresh";
import { getExerciseTemplates, getWorkouts, saveRoutine } from "@/lib/hevy";
import { isLang, MESSAGES } from "@/lib/i18n";
import { musclesWorked, sortWorkouts } from "@/lib/muscles";
import { GROUPS, MODES, RECENT } from "@/lib/next";
import { sameOrigin } from "@/lib/origin";
import { COOKIES, cookieOptions } from "@/lib/session";

/** Guarda la próxima sesión en las rutinas de Hevy. Siempre en la misma, para no llenarlas. */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return fail("origin", 403);
  const token = request.cookies.get(COOKIES.access)?.value;
  if (!token) return fail("expired", 401);

  const body = (await request.json().catch(() => null)) ?? {};
  const { group, mode, unit, lang } = body;
  const edits = readEdits(body.edits);
  if (!GROUPS.includes(group) || !MODES.includes(mode) || !["kg", "lb"].includes(unit) || !edits) return fail("invalid", 400);
  const language = isLang(lang) ? lang : "en";
  const t = MESSAGES[language];

  try {
    // Con cambios, o en un día nuevo, puede hacer falta un ejercicio que hizo hace mucho.
    const all = body.starter === true || edits.add.length > 0 || Object.keys(edits.swap).length > 0;
    // El plan se calcula aquí de nuevo: nunca se guarda lo que mande el navegador.
    const [workouts, templates] = await Promise.all([getWorkouts(token, all ? undefined : RECENT / 10), getExerciseTemplates(token)]);
    const { kinds } = sortWorkouts(workouts, templates);
    const data = { workouts, kinds, assisted: [...assistedIds(templates)], worked: musclesWorked(workouts, templates), fresh: freshFor(workouts, templates) };
    const plan = build(data, group, mode, unit, Date.now(), edits);
    if (!plan || plan.exercises.length === 0) return fail("invalid", 400);

    const id = await saveRoutine(token, request.cookies.get(COOKIES.next)?.value, {
      title: t.next.routineTitle(t.kinds[group as keyof typeof t.kinds]).slice(0, 100),
      notes: t.next.routineNotes,
      exercises: forHevy(plan.exercises),
    }, isNextTitle);
    const res = NextResponse.json({ ok: true });
    if (id) res.cookies.set(COOKIES.next, id, cookieOptions(60 * 60 * 24 * 365));
    return res;
  } catch (error) {
    return saveFailed(error);
  }
}
