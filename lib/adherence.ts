import type { HevyRoutine, HevyWorkout } from "./hevy";
import { daysSince, getRhythm, weeklyPace } from "./rhythm";

const DAY = 86_400_000;

export type Week = { from: string; to: string; done: number };
export type Weekly = { usual: number; weeks: Week[] };

/**
 * Los últimos 28 días en bloques de 7, comparados con tu ritmo habitual.
 * Son bloques de 7 días hasta hoy, no semanas de lunes a domingo: así un
 * martes no parece que vayas mal.
 */
export function weeklyAttendance(dates: string[], now = Date.now()): Weekly | null {
  const pace = weeklyPace(dates);
  if (pace === null) return null;
  const weeks = [0, 1, 2, 3].map((i) => {
    const to = now - i * 7 * DAY;
    const from = to - 7 * DAY;
    return {
      from: new Date(from).toISOString(),
      to: new Date(to).toISOString(),
      done: dates.filter((d) => Date.parse(d) > from && Date.parse(d) <= to).length,
    };
  });
  return { usual: Math.max(1, Math.round(pace)), weeks };
}

export type RoutineStatus = {
  id: string;
  title: string;
  days: number;
  usualGap: number | null;
  overdue: boolean;
  setsDone: number;
  setsPlanned: number;
  skipped: string[];
};

const workingSets = (sets: { type: string }[]) => sets.filter((s) => s.type !== "warmup").length;

/** Series hechas y ejercicios saltados en un entreno, frente a lo que pedía su rutina. */
export function compareToRoutine(workout: HevyWorkout, routine: HevyRoutine) {
  const done = new Map<string, number>();
  for (const e of workout.exercises) {
    done.set(e.exercise_template_id, (done.get(e.exercise_template_id) ?? 0) + workingSets(e.sets));
  }
  let setsDone = 0;
  let setsPlanned = 0;
  const skipped: string[] = [];
  for (const e of routine.exercises) {
    const planned = workingSets(e.sets);
    if (planned === 0) continue;
    const available = done.get(e.exercise_template_id) ?? 0;
    // Las series de más en un ejercicio no compensan las que faltan en otro.
    const used = Math.min(planned, available);
    done.set(e.exercise_template_id, available - used);
    setsPlanned += planned;
    setsDone += used;
    if (used === 0) skipped.push(e.title);
  }
  return { setsDone, setsPlanned, skipped };
}

/** Cada rutina que la persona usa: cuándo la hizo, si le toca y si la completó. */
export function routineStatus(workouts: HevyWorkout[], routines: HevyRoutine[], ignoreId?: string, now = Date.now()): RoutineStatus[] {
  return routines
    .filter((r) => r.id !== ignoreId)
    .flatMap((routine) => {
      const done = workouts.filter((w) => w.routine_id === routine.id);
      if (done.length === 0) return [];
      const latest = done.reduce((a, b) => (Date.parse(a.start_time) > Date.parse(b.start_time) ? a : b));
      const days = daysSince(latest.start_time, now);
      const rhythm = getRhythm(done.map((w) => w.start_time), 8);
      // Una rutina abandonada hace más de 12 semanas ya no forma parte de tu plan.
      if (days > 84) return [];
      return [{
        id: routine.id,
        title: routine.title,
        days,
        usualGap: rhythm?.usualGap ?? null,
        overdue: rhythm !== null && days >= rhythm.limit,
        ...compareToRoutine(latest, routine),
      }];
    })
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) || b.days - a.days);
}
