import { routineStatus, type RoutineStatus } from "./adherence";
import { assistedIds, recentDistinct } from "./comeback";
import type { ExerciseTemplate, HevyRoutine, HevyWorkout } from "./hevy";
import { muscleStatus, workoutKinds, type Kind, type MuscleStatus } from "./muscles";
import { daysSince, getRhythm, pastBreaks, weeklyPace } from "./rhythm";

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
  routines: RoutineStatus[] | null;
  muscles: MuscleStatus[] | null;
  comeback: HevyWorkout[];
  assisted: string[];
};

/**
 * Todo lo que enseña la página, calculado a partir de los datos de Hevy. La demo
 * usa esta misma función, así que se comporta igual que una cuenta real.
 * `templates` y `routines` son null si Hevy no los ha dado: el resto sigue funcionando.
 */
export function buildView(
  workouts: HevyWorkout[],
  templates: ExerciseTemplate[] | null,
  routines: HevyRoutine[] | null,
  ownRoutine: string | undefined,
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
    usual: pace === null ? null : Math.max(1, Math.round(pace)),
    gaps,
    workouts: workouts.map(slim),
    kinds: templates ? workoutKinds(workouts, templates) : {},
    routines: routines && routineStatus(workouts, routines, ownRoutine, now),
    muscles: templates && muscleStatus(workouts, templates, now),
    comeback: templates ? recentDistinct(workouts).map(slim) : [],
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
