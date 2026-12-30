import { LB, learnGym, type Gym, type Unit } from "./gym";
import type { HevyWorkout } from "./hevy";

export const CUTS = [0, 5, 10, 15, 20, 25, 30] as const;
export type { Unit };

export type PlannedSet = {
  type: string;
  weight_kg: number | null;
  reps: number | null;
  distance_meters: number | null;
  duration_seconds: number | null;
};

export type PlannedExercise = {
  title: string;
  exercise_template_id: string;
  superset_id: number | null;
  setsBefore: number;
  weightBefore: number | null;
  sets: PlannedSet[];
};

/**
 * Cuánto peso quitar según el parón. Es un punto de partida prudente nuestro,
 * no un dato científico, y por eso la persona puede cambiarlo.
 */
export function suggestedCut(daysOff: number) {
  if (daysOff <= 9) return 5;
  return daysOff <= 21 ? 15 : 20;
}

/** Después de la sesión fácil, qué parte del peso de antes toca en cada sesión hasta recuperarlo entero. */
export function ramp(gapDays: number, start = 0.8) {
  if (gapDays < 10) return start < 0.88 ? [0.95, 1] : [1];
  // Quien empieza con mucho menos peso tiene más escalones, para que ninguno sea grande.
  if (start < 0.73) return [0.8, 0.9, 1];
  if (gapDays >= 60) return [0.85, 0.92, 1];
  return start < 0.78 ? [0.85, 0.95, 1] : [0.9, 1];
}

/** El plan de vuelta en porcentajes: la sesión fácil de hoy y las que la siguen. */
export function stepsBack(daysOff: number, cut: number) {
  const easy = 100 - cut;
  return [easy, ...ramp(daysOff, easy / 100).map((s) => Math.round(s * 100)).filter((s) => s > easy)];
}

export function showWeight(weightKg: number, unit: Unit) {
  return `${Number((unit === "lb" ? weightKg / LB : weightKg).toFixed(1))} ${unit}`;
}

/** El mismo entreno con la mitad de series y menos peso. */
export function planComeback(workout: HevyWorkout, cut: number, unit: Unit, assisted: Set<string>, gym: Gym = learnGym([workout], unit)): PlannedExercise[] {
  return workout.exercises.flatMap((exercise) => {
    const working = exercise.sets.filter((s) => s.type !== "warmup");
    if (working.length === 0) return [];
    // En los ejercicios asistidos el peso es ayuda: quitarlo los haría más duros.
    const keepWeight = assisted.has(exercise.exercise_template_id);
    return [{
      title: exercise.title,
      exercise_template_id: exercise.exercise_template_id,
      superset_id: exercise.superset_id ?? null,
      setsBefore: working.length,
      weightBefore: working[0].weight_kg || null,
      sets: working.slice(0, Math.ceil(working.length / 2)).map((s) => ({
        type: "normal",
        weight_kg: s.weight_kg && !keepWeight ? gym.down(exercise, s.weight_kg, cut) : s.weight_kg,
        reps: s.reps,
        distance_meters: s.distance_meters == null ? null : Math.round(s.distance_meters),
        duration_seconds: s.duration_seconds == null ? null : Math.round(s.duration_seconds),
      })),
    }];
  });
}

export function assistedIds(templates: { id: string; type?: string }[]) {
  return new Set(templates.filter((t) => t.type === "bodyweight_assisted_reps").map((t) => t.id));
}

/** Los últimos entrenos distintos, para poder elegir cuál repetir. */
export function recentDistinct(workouts: HevyWorkout[], max = 4) {
  const seen = new Set<string>();
  return workouts.filter((w) => {
    const key = w.exercises.map((e) => e.exercise_template_id).sort().join();
    if (!w.exercises.some((e) => e.sets.some((s) => s.type !== "warmup")) || seen.has(key)) return false;
    seen.add(key);
    return seen.size <= max;
  });
}
