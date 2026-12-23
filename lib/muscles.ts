import type { ExerciseTemplate, HevyWorkout } from "./hevy";
import { daysSince, getRhythm } from "./rhythm";

// Los músculos de Hevy, agrupados como los piensa la gente en el gimnasio.
const GROUPS: Record<string, string> = {
  chest: "Chest",
  lats: "Back",
  upper_back: "Back",
  traps: "Back",
  lower_back: "Lower back",
  shoulders: "Shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  quadriceps: "Quads",
  hamstrings: "Hamstrings",
  glutes: "Glutes",
  calves: "Calves",
  abdominals: "Abs",
};

export type MuscleStatus = {
  name: string;
  days: number;
  usualGap: number;
  limit: number;
  overdue: boolean;
};

/**
 * Días que lleva cada músculo sin trabajarse. Cuentan también los secundarios:
 * el press banca trabaja el tríceps aunque no sea su músculo principal.
 * Solo salen los músculos que la persona entrena con regularidad.
 */
export function muscleStatus(workouts: HevyWorkout[], templates: ExerciseTemplate[], now = Date.now()): MuscleStatus[] {
  const byId = new Map(templates.map((t) => [t.id, t]));
  const dates = new Map<string, string[]>();

  for (const workout of workouts) {
    const worked = new Set<string>();
    for (const exercise of workout.exercises) {
      const template = byId.get(exercise.exercise_template_id);
      if (!template || !exercise.sets.some((s) => s.type !== "warmup")) continue;
      for (const muscle of [template.primary_muscle_group, ...(template.secondary_muscle_groups ?? [])]) {
        if (GROUPS[muscle]) worked.add(GROUPS[muscle]);
      }
    }
    for (const name of worked) dates.set(name, [...(dates.get(name) ?? []), workout.start_time]);
  }

  return [...dates]
    .flatMap(([name, list]) => {
      const rhythm = getRhythm(list, 8);
      if (!rhythm) return [];
      const latest = list.reduce((a, b) => (Date.parse(a) > Date.parse(b) ? a : b));
      const days = daysSince(latest, now);
      return [{ name, days, usualGap: rhythm.usualGap, limit: rhythm.limit, overdue: days >= rhythm.limit }];
    })
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) || b.days - a.days);
}
