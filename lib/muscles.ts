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

export type Kind = "push" | "pull" | "legs" | "mixed";

const KIND: Record<string, Kind> = {
  Chest: "push", Shoulders: "push", Triceps: "push",
  Back: "pull", Biceps: "pull",
  Quads: "legs", Hamstrings: "legs", Glutes: "legs", Calves: "legs",
};

export const kindOf = (muscle: string): Kind => KIND[muscle] ?? "mixed";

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

/** De qué va cada entreno, según el músculo principal de la mayoría de sus series. */
export function workoutKinds(workouts: HevyWorkout[], templates: ExerciseTemplate[]): Record<string, Kind> {
  const byId = new Map(templates.map((t) => [t.id, t.primary_muscle_group]));
  return Object.fromEntries(
    workouts.map((w) => {
      const sets = { push: 0, pull: 0, legs: 0, mixed: 0 };
      for (const e of w.exercises) {
        const kind = kindOf(GROUPS[byId.get(e.exercise_template_id) ?? ""] ?? "");
        sets[kind] += e.sets.filter((s) => s.type !== "warmup").length;
      }
      const total = sets.push + sets.pull + sets.legs;
      const main = (["push", "pull", "legs"] as const).find((k) => sets[k] > total * 0.6);
      return [w.id, main ?? "mixed"];
    }),
  );
}
