import { freshFor, type Fresh } from "./fresh";
import { assistedIds, forReturn } from "./comeback";
import type { ExerciseTemplate, HevyWorkout } from "./hevy";
import { musclesWorked, muscleStatus, sortWorkouts, type Kind, type MuscleStatus, type Part, type Worked } from "./muscles";
import { daysSince, getRhythm, goalFrom, pastBreaks, weeklyPace } from "./rhythm";

/** Los entrenos que se piden a Hevy como mucho: un año entrenando a diario. */
export const MAX_WORKOUTS = 360;

export type View = {
  now: number;
  days: number;
  limit: number | null;
  pace: number | null;
  usual: number | null;
  gaps: { from: string; to: string; alertDay: number }[];
  workouts: HevyWorkout[];
  kinds: Record<string, Kind>;
  /** Lo que toca cada entreno: uno de cuerpo entero cuenta como empuje, tirón y pierna. */
  parts: Record<string, Part[]>;
  muscles: MuscleStatus[] | null;
  /** Qué músculos trabaja cada ejercicio. */
  worked: Record<string, Worked>;
  fresh: Fresh;
  comeback: HevyWorkout[];
  assisted: string[];
};

/**
 * Todo lo que enseña la página, calculado a partir de los datos de Hevy. La demo
 * usa esta misma función, así que se comporta igual que una cuenta real.
 * `templates` es null si Hevy no los ha dado: el resto sigue funcionando.
 */
export function buildView(
  workouts: HevyWorkout[],
  templates: ExerciseTemplate[] | null,
  now: number,
): View | null {
  if (workouts.length === 0) return null;
  const dates = workouts.map((w) => w.start_time);
  const days = daysSince(dates[0], now);
  const pace = weeklyPace(dates);
  const rhythm = getRhythm(dates);
  // Un parón en marcha se marca igual que los pasados, hasta hoy.
  const gaps: View["gaps"] = pastBreaks(dates);
  if (rhythm && days >= rhythm.limit) {
    gaps.push({ from: dates[0], to: new Date(now).toISOString(), alertDay: rhythm.limit });
  }
  return {
    now,
    days,
    limit: rhythm?.limit ?? null,
    pace,
    usual: pace === null ? null : goalFrom(pace),
    gaps,
    workouts: workouts.map(slim),
    ...(templates ? sortWorkouts(workouts, templates) : { kinds: {}, parts: {} }),
    muscles: templates && muscleStatus(workouts, templates, now),
    worked: templates ? musclesWorked(workouts, templates) : {},
    fresh: templates ? freshFor(workouts, templates) : {},
    comeback: templates ? forReturn(workouts, sortWorkouts(workouts, templates).kinds).map(slim) : [],
    assisted: templates ? [...assistedIds(templates)] : [],
  };
}

/** Solo lo que se enseña: el resto de datos de Hevy no sale del servidor. */
function slim(w: HevyWorkout): HevyWorkout {
  return {
    id: w.id,
    title: w.title,
    start_time: w.start_time,
    end_time: w.end_time,
    exercises: w.exercises.map((e) => ({
      title: e.title,
      exercise_template_id: e.exercise_template_id,
      superset_id: e.superset_id,
      sets: e.sets.map(({ type, weight_kg, reps, distance_meters, duration_seconds }) => ({ type, weight_kg, reps, distance_meters, duration_seconds })),
    })),
  };
}
