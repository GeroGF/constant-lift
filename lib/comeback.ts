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
  /** El calentamiento que apuntó. No se cuenta en lo que se enseña, pero va a la rutina. */
  warmup?: PlannedSet[];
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

type Sets = HevyWorkout["exercises"][number]["sets"];
const work = (sets: Sets) => sets.filter((s) => s.type !== "warmup");
const heaviest = (sets: Sets) => Math.max(0, ...sets.map((s) => s.weight_kg ?? 0));
const middle = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) / 2)];

/** Las series que suele hacer: la mediana de las últimas veces. Con menos de dos no se sabe. */
export const usualCount = (counts: number[]) => (counts.length < 2 ? 0 : middle(counts.slice(0, 4)));

/** El calentamiento de la persona, sin lo que ya pesaría como las series de verdad. */
export function warmupFor(sets: Sets, top: number): PlannedSet[] {
  return sets.filter((s) => s.type === "warmup" && (s.weight_kg ?? 0) <= top * 0.9).map((s) => ({
    type: "warmup", weight_kg: s.weight_kg, reps: s.reps, distance_meters: s.distance_meters ?? null, duration_seconds: s.duration_seconds ?? null,
  }));
}

/** Las series que dicen cómo entrena: fuera un cero de más al apuntar y los intentos de máximo. */
function honest(sets: Sets, earlier: Sets[]) {
  const tops = earlier.slice(0, 6).map(heaviest).filter((kg) => kg > 0);
  const usual = tops.length >= 2 ? middle(tops) : null;
  const sane = sets.filter((s) => !s.weight_kg || usual === null || (s.weight_kg <= usual * 2 && s.weight_kg >= usual * 0.3));
  const top = heaviest(sane);
  const atTop = sane.filter((s) => s.weight_kg === top);
  const max = top > 0 && atTop.length === 1 && (atTop[0].reps ?? 0) <= 2 && (sane.length > 1 || (usual !== null && top > usual * 1.03));
  const rest = max ? sane.filter((s) => s !== atTop[0]) : sane;
  return rest.length ? rest : (earlier[0] ?? sane);
}

/** Correr o aguantar también baja, en números redondos. */
const round = (n: number, step: number) => Math.max(step, Math.round(n / step) * step);
const shorter = (seconds: number, cut: number) => round((seconds * (100 - cut)) / 100, seconds >= 300 ? 60 : 5);
const closer = (meters: number, cut: number) => round((meters * (100 - cut)) / 100, meters >= 1000 ? 100 : 10);

/**
 * El mismo entreno con la mitad de las series que suele hacer y menos peso. `history` son sus entrenos,
 * del más nuevo al más antiguo: sirven para no copiar un error, un intento de máximo ni otra sesión fácil.
 */
export function planComeback(workout: HevyWorkout, cut: number, unit: Unit, assisted: Set<string>, gym: Gym = learnGym([workout], unit), history: HevyWorkout[] = []): PlannedExercise[] {
  const before = history.filter((w) => Date.parse(w.start_time) < Date.parse(workout.start_time));
  return pairUp(workout.exercises.flatMap((exercise) => {
    const done = work(exercise.sets);
    if (done.length === 0) return [];
    const id = exercise.exercise_template_id;
    const earlier = before.map((w) => w.exercises.filter((e) => e.exercise_template_id === id).flatMap((e) => work(e.sets))).filter((sets) => sets.length > 0);
    const working = honest(done, earlier);
    // En los ejercicios asistidos el peso es ayuda: quitarlo los haría más duros.
    const keepWeight = assisted.has(id);
    const count = Math.ceil(Math.max(working.length, usualCount(earlier.map((sets) => sets.length))) / 2);
    // De una pirámide, las de más peso: son las que dicen cuánto levanta.
    const main = keepWeight ? working.slice(0, count) : [...working].sort((a, b) => (b.weight_kg ?? 0) - (a.weight_kg ?? 0)).slice(0, count);
    const sets = working.filter((s) => main.includes(s)).map((s): PlannedSet => {
      const free = !s.weight_kg && !s.reps;
      return {
        type: "normal",
        weight_kg: s.weight_kg && !keepWeight ? gym.down(exercise, s.weight_kg, cut) : s.weight_kg,
        reps: s.reps,
        distance_meters: s.distance_meters == null ? null : free ? closer(s.distance_meters, cut) : Math.round(s.distance_meters),
        duration_seconds: s.duration_seconds == null ? null : free ? shorter(s.duration_seconds, cut) : Math.round(s.duration_seconds),
      };
    });
    // Si el último día solo le dio tiempo a una serie, la vuelta no tiene por qué ser más corta.
    while (sets.length > 0 && sets.length < count) sets.push(sets.at(-1)!);
    return [{
      title: exercise.title,
      exercise_template_id: id,
      superset_id: exercise.superset_id ?? null,
      setsBefore: Math.max(working.length, count),
      weightBefore: heaviest(working) || null,
      sets,
      warmup: keepWeight ? [] : warmupFor(exercise.sets, Math.max(0, ...sets.map((s) => s.weight_kg ?? 0))),
    }];
  }));
}

/** Una superserie de un solo ejercicio no es una superserie. */
export function pairUp<T extends { superset_id: number | null }>(list: T[]): T[] {
  return list.map((e) => (e.superset_id !== null && list.filter((x) => x.superset_id === e.superset_id).length < 2 ? { ...e, superset_id: null } : e));
}

/** Como lo espera Hevy, con el calentamiento delante. El descanso lo pone `saveRoutine`, que ve las rutinas de la persona. */
export const forHevy = (list: PlannedExercise[]) =>
  list.map((e) => ({ exercise_template_id: e.exercise_template_id, superset_id: e.superset_id, notes: null, sets: [...(e.warmup ?? []), ...e.sets] }));

export function assistedIds(templates: { id: string; type?: string }[]) {
  return new Set(templates.filter((t) => t.type === "bodyweight_assisted_reps").map((t) => t.id));
}

/** Para volver sirve el último entreno de verdad: no un rato de core o de cardio, salvo que no haga otra cosa. */
export function forReturn(workouts: HevyWorkout[], kinds: Record<string, string>) {
  const real = workouts.filter((w) => kinds[w.id] !== "core" && kinds[w.id] !== "mixed");
  return recentDistinct(real.length ? real : workouts);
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
