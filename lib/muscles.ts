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
  abdominals: "Core",
};

/** Los que se cuentan y se recomiendan, como los nombra la gente en el gimnasio. */
export const MUSCLES = ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Quads", "Hamstrings", "Glutes", "Calves", "Core"] as const;

/** El músculo principal de un ejercicio, con el nombre que se enseña. */
export const mainMuscle = (t?: ExerciseTemplate): string | undefined => (t ? GROUPS[t.primary_muscle_group] : undefined);

export type Part = "push" | "pull" | "legs";
/** `upper` es empuje con tirón, `full` lleva también pierna, `core` es un día solo de core y `mixed`, lo que no se puede clasificar. */
export type Kind = Part | "upper" | "full" | "core" | "mixed";
const PARTS: Part[] = ["push", "pull", "legs"];

const KIND: Record<string, Part> = {
  Chest: "push", Shoulders: "push", Triceps: "push",
  Back: "pull", Biceps: "pull",
  Quads: "legs", Hamstrings: "legs", Glutes: "legs", Calves: "legs",
};

export const kindOf = (muscle: string): Part | "mixed" => KIND[muscle] ?? "mixed";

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

export type Worked = { main: string; also: string[] };

/** Qué músculos trabaja cada ejercicio que se ha hecho, con el nombre que se enseña. El principal va aparte. */
export function musclesWorked(workouts: HevyWorkout[], templates: ExerciseTemplate[]): Record<string, Worked> {
  const used = new Set(workouts.flatMap((w) => w.exercises.map((e) => e.exercise_template_id)));
  return Object.fromEntries(templates.flatMap((t) => {
    const main = GROUPS[t.primary_muscle_group];
    if (!used.has(t.id) || !main) return [];
    const also = new Set((t.secondary_muscle_groups ?? []).map((m) => GROUPS[m]).filter((m) => m && m !== main));
    return [[t.id, { main, also: [...also] }]];
  }));
}

/** A qué parte cuenta cada músculo de Hevy. Los que no están (abdomen, cardio…) no deciden nada. */
const PART_OF: Record<string, Part[]> = {
  chest: ["push"], shoulders: ["push"], triceps: ["push"],
  lats: ["pull"], upper_back: ["pull"], traps: ["pull"], lower_back: ["pull"], biceps: ["pull"], forearms: ["pull"],
  quadriceps: ["legs"], hamstrings: ["legs"], glutes: ["legs"], calves: ["legs"], abductors: ["legs"], adductors: ["legs"],
  full_body: ["push", "pull", "legs"],
};

/** Desde qué parte de las series un entreno es solo de eso, y desde cuál se considera que lo toca. */
const MOSTLY = 0.75;
const SOME = 0.2;

/** De qué va cada entreno y qué partes toca, según el músculo principal de sus series. */
export function sortWorkouts(workouts: HevyWorkout[], templates: ExerciseTemplate[]) {
  const byId = new Map(templates.map((t) => [t.id, t.primary_muscle_group]));
  const kinds: Record<string, Kind> = {};
  const parts: Record<string, Part[]> = {};
  for (const w of workouts) {
    const sets = { push: 0, pull: 0, legs: 0 };
    for (const e of w.exercises) {
      const to = PART_OF[byId.get(e.exercise_template_id) ?? ""] ?? [];
      for (const part of to) sets[part] += e.sets.filter((s) => s.type !== "warmup").length / to.length;
    }
    const all = w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.type !== "warmup").length, 0);
    const core = w.exercises.filter((e) => GROUPS[byId.get(e.exercise_template_id) ?? ""] === "Core").reduce((n, e) => n + e.sets.filter((s) => s.type !== "warmup").length, 0);
    const total = sets.push + sets.pull + sets.legs;
    parts[w.id] = PARTS.filter((k) => total > 0 && sets[k] >= total * SOME);
    kinds[w.id] = total === 0 ? (core > 0 && core >= all / 2 ? "core" : "mixed") : (PARTS.find((k) => sets[k] >= total * MOSTLY) ?? (parts[w.id].includes("legs") ? "full" : "upper"));
  }
  return { kinds, parts };
}
