// Lo que falta: una parte del cuerpo que casi no entrena, un músculo que se queda corto o un ejercicio
// que dejó de hacer. De cada uno, qué ejercicios puede añadir. Siempre decide ella.
import { balanceOf, type Balance } from "./balance";
import type { Unit } from "./comeback";
import type { Choice, Fresh } from "./fresh";
import { learnGym } from "./gym";
import { kindOf, type Part, type Worked } from "./muscles";
import { history, known, LATELY, prepare, RECENT, type Data, type Group, type Mode, type NextExercise, type NextSession } from "./next";
import { daysSince } from "./rhythm";

const DAY = 86_400_000;
export type Full = Data & { worked: Record<string, Worked>; fresh: Fresh };
const PARTS: Part[] = ["push", "pull", "legs"];
/** Con menos entrenos en un mes no se puede decir que falte nada. */
const ENOUGH = 6;
/** Una parte con menos de un quinto de las series que otra casi no se entrena. */
const HARDLY = 0.2;
const SETS = 3;

/** Un ejercicio que no ha hecho nunca: sin peso, porque no se inventa. Lo pone ella. */
export function newOne({ id, title, type }: Choice, count = SETS): NextExercise {
  const timed = type === "duration";
  const bare = timed || type === "reps_only" || type === "bodyweight_reps";
  return {
    title, exercise_template_id: id, superset_id: null, setsBefore: count, weightBefore: null, change: "new", days: 0, free: !bare,
    sets: Array.from({ length: count }, () => ({ type: "normal", weight_kg: null, reps: timed ? null : bare ? 12 : 10, distance_meters: null, duration_seconds: timed ? 30 : null })),
  };
}

export const muscleOf = ({ worked, fresh }: Pick<Full, "worked" | "fresh">, id: string) =>
  worked[id]?.main ?? Object.keys(fresh).find((m) => fresh[m].some((c) => c.id === id));

/** Un ejercicio suyo, listo con su peso, o uno de la lista. Nada si no se conoce. */
export function exerciseFor({ workouts, assisted, fresh }: Full, id: string, mode: Mode, unit: Unit, now: number, count = SETS): NextExercise | null {
  const mine = workouts.flatMap((w) => w.exercises).find((e) => e.exercise_template_id === id);
  const done = mine ? history(workouts, id, now) : [];
  if (mine && done.length) return { ...prepare(mine, done, mode, learnGym(workouts.slice(0, RECENT), unit), assisted, count), superset_id: null };
  const choice = Object.values(fresh).flat().find((c) => c.id === id);
  return choice ? newOne(choice, count) : null;
}

/** Lo que puede hacer para un músculo: primero lo suyo, de lo que mejor conoce a lo que menos, y luego lo nuevo. */
export function optionsFor(data: Full, muscle: string, now: number, not: Set<string>): string[] {
  const own = known(data.workouts, data.worked, muscle, now).map((k) => k.exercise.exercise_template_id);
  return [...own.slice(0, 5), ...(data.fresh[muscle] ?? []).map((c) => c.id)].filter((id) => !not.has(id));
}

export type Missing = { part: Part; sets: number; top: Part; topSets: number };

/** La parte que casi no entrena desde hace un mes, o nada si va equilibrado. */
export function missingPart({ workouts, worked }: Pick<Full, "workouts" | "worked">, mode: Mode, now: number): Missing | null {
  const lately = workouts.filter((w) => now - Date.parse(w.start_time) < LATELY * DAY);
  // Con poco tiempo, al volver de un parón o sin un mes de historial no toca señalar nada.
  if (mode === "busy" || lately.length < ENOUGH || daysSince(workouts[0].start_time, now) >= 14 || daysSince(workouts.at(-1)!.start_time, now) < LATELY) return null;
  const direct = { push: 0, pull: 0, legs: 0 };
  const total = { push: 0, pull: 0, legs: 0 };
  for (const e of lately.flatMap((w) => w.exercises)) {
    const on = worked[e.exercise_template_id];
    if (!on) continue;
    const sets = e.sets.filter((s) => s.type !== "warmup").length;
    const main = kindOf(on.main);
    if (main !== "mixed") { direct[main] += sets; total[main] += sets; }
    // Un peso muerto también es pierna, aunque en Hevy cuente como espalda.
    for (const part of new Set(on.also.map(kindOf))) if (part !== "mixed" && part !== main) total[part] += sets / 2;
  }
  const top = PARTS.reduce((a, b) => (direct[b] > direct[a] ? b : a));
  const part = PARTS.reduce((a, b) => (total[b] < total[a] ? b : a));
  return direct[top] >= 12 && total[part] <= direct[top] * HARDLY ? { part, sets: direct[part], top, topSets: direct[top] } : null;
}

const START: Record<Part, [muscle: string, count: number][]> = { push: [["Chest", 1], ["Shoulders", 1], ["Triceps", 1]], pull: [["Back", 2], ["Biceps", 1]], legs: [["Quads", 1], ["Hamstrings", 1], ["Calves", 1]] };

/** Un día sencillo de una parte que no entrena: con lo que hizo alguna vez o, si no, con lo más conocido de Hevy. */
export function starterFor(data: Full, part: Part, unit: Unit, now: number): NextSession | null {
  const exercises = START[part].flatMap(([muscle, count]) => optionsFor(data, muscle, now, new Set()).slice(0, count)).flatMap((id) => exerciseFor(data, id, "keep", unit, now) ?? []);
  if (exercises.length === 0) return null;
  const sets = exercises.reduce((n, e) => n + e.sets.length, 0);
  return { exercises, minutes: Math.max(20, Math.round((sets * 3) / 5) * 5), from: data.workouts[0].start_time, alternates: false, stuck: null, back: null, starter: true };
}

/** Los músculos de cada día. El core cabe al final de cualquiera. */
const TRAINS: Record<Group, string[]> = {
  push: ["Chest", "Shoulders", "Triceps"],
  pull: ["Back", "Biceps"],
  legs: ["Quads", "Hamstrings", "Glutes", "Calves"],
  upper: ["Chest", "Shoulders", "Triceps", "Back", "Biceps"],
  full: ["Chest", "Shoulders", "Back", "Quads", "Hamstrings", "Glutes", "Biceps", "Triceps", "Calves"],
  core: [],
};
const BIG = ["Chest", "Back", "Quads", "Hamstrings", "Shoulders", "Glutes"];
/** Lo primero, un músculo grande sin nada; luego el core, lo que se está dejando, los pequeños y, al final, lo que va corto. */
const weight = (b: Balance) => (b.level === "none" ? (BIG.includes(b.muscle) ? 0 : b.muscle === "Core" ? 1 : 3) : b.level === "late" ? 2 : 4 + b.weekly / 10);

/** Un día de core propio, hecho al menos dos veces hace poco: entonces no hace falta ponerlo al final de otros. */
export const coreDays = ({ workouts, kinds }: Data, now: number) => workouts.filter((w) => kinds[w.id] === "core" && daysSince(w.start_time, now) <= 84).length >= 2;

export type Advice = {
  /** `never`, nunca; `gap`, hace tiempo; `low`, pocas series; `dropped`, un ejercicio que hacía y dejó. */
  why: "never" | "gap" | "low" | "dropped";
  muscle: string;
  days: number | null;
  weekly: number;
  /** El que más entrena, para comparar. */
  top: { muscle: string; weekly: number };
  /** Los ejercicios que puede añadir, del que mejor le encaja al que menos. */
  options: string[];
  /** Si corre más prisa que un ejercicio atascado. */
  urgent: boolean;
};

/** Con una sesión ya tan larga solo se añade lo que no hace nunca. */
const LONG = 7;

/** Lo más importante que le falta ese día, o nada si va bien. `skip` son los músculos que no le interesan. */
export function adviceFor(data: Full, group: Group, plan: NextSession, mode: Mode, now: number, skip: string[] = []): Advice | null {
  const { workouts, worked } = data;
  // Con poco tiempo no se añade nada, después de un parón primero hay que volver, y quien empieza bastante hace.
  if (mode === "busy" || plan.back || plan.starter || workouts.length < 4 || daysSince(workouts[0].start_time, now) >= 14 || daysSince(workouts.at(-1)!.start_time, now) < 14) return null;
  const all = balanceOf(workouts, worked, now);
  const top = all.reduce((a, b) => (b.weekly > a.weekly ? b : a));
  const inPlan = new Set(plan.exercises.map((e) => e.exercise_template_id));
  const already = (muscle: string) => plan.exercises.filter((e) => worked[e.exercise_template_id]?.main === muscle).length;
  const mine = [...TRAINS[group], ...(group === "core" || !coreDays(data, now) ? ["Core"] : [])];
  const short = all
    .filter((b) => mine.includes(b.muscle) && b.level !== "ok" && !skip.includes(b.muscle))
    // Si llevaba tiempo sin él y esta sesión ya lo trabaja, no falta nada más.
    .filter((b) => b.level === "low" || !plan.exercises.some((e) => { const on = worked[e.exercise_template_id]; return on?.main === b.muscle || on?.also.includes(b.muscle); }))
    // Y si solo va corto, otro ejercicio de un músculo pequeño que ya tiene el suyo sobra.
    .filter((b) => b.level === "none" || (plan.exercises.length < LONG && already(b.muscle) < (BIG.includes(b.muscle) ? 2 : 1)))
    .sort((a, b) => weight(a) - weight(b));
  for (const b of short) {
    const options = optionsFor(data, b.muscle, now, inPlan);
    if (options.length === 0) continue;
    return { why: b.level === "low" ? "low" : b.days === null ? "never" : "gap", muscle: b.muscle, days: b.days, weekly: b.weekly, top, options, urgent: b.level !== "low" };
  }
  const left = droppedFor(data, group, plan, now, skip);
  return left && { ...left, weekly: all.find((b) => b.muscle === left.muscle)!.weekly, top };
}

/** Entrenos de ese grupo sin él y hasta cuándo se recuerda un ejercicio que era suyo. */
const MINE = 4;
const SKIPPED = 4;
const FORGOTTEN = 120;

/** Un ejercicio de ese día que hacía a menudo y lleva semanas sin hacer, aunque ese músculo ya lo trabaje otro. */
function droppedFor({ workouts, kinds, worked }: Full, group: Group, plan: NextSession, now: number, skip: string[]): Omit<Advice, "weekly" | "top"> | null {
  if (plan.exercises.length >= LONG) return null;
  const mine = workouts.filter((w) => kinds[w.id] === group);
  const left = TRAINS[group]
    .filter((muscle) => !skip.includes(muscle))
    .flatMap((muscle) => known(workouts, worked, muscle, now).map((k) => ({ ...k, muscle })))
    .filter(({ exercise, times, days }) => times >= MINE && days >= LATELY && days <= FORGOTTEN
      && !plan.exercises.some((e) => e.exercise_template_id === exercise.exercise_template_id)
      && mine.filter((w) => daysSince(w.start_time, now) < days).length >= SKIPPED)
    .sort((a, b) => b.times - a.times)[0];
  return left ? { why: "dropped", muscle: left.muscle, days: left.days, options: [left.exercise.exercise_template_id], urgent: false } : null;
}
