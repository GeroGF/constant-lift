// La próxima sesión: qué grupo toca, con qué ejercicios y con cuánto peso. Todo sale de los
// entrenos de la persona; no se inventa ningún ejercicio que no haga ya.
import { lighter, type PlannedExercise, type PlannedSet, type Unit } from "./comeback";
import type { HevyWorkout } from "./hevy";
import type { Kind, Worked } from "./muscles";
import type { PhaseKind } from "./phase";
import { daysSince } from "./rhythm";

/** Con los últimos 60 entrenos basta, y el servidor hace las mismas cuentas al guardar. */
export const RECENT = 60;
const WEEKS = 12;
const DAY = 86_400_000;
export type Group = Exclude<Kind, "mixed">;
export type Mode = PhaseKind | "keep";
export const MODES: Mode[] = ["build", "keep", "busy"];
export const GROUPS: Group[] = ["push", "pull", "legs", "upper", "full"];

export type Turn = {
  /** Los grupos que entrena, con los días que lleva cada uno. El que toca va primero. */
  groups: { group: Group; days: number }[];
  /** Detrás de cuál suele ir, o nada si se elige por ser el que más ha descansado. */
  after: Group | null;
};

const recent = (workouts: HevyWorkout[], now: number) => workouts.slice(0, RECENT).filter((w) => now - Date.parse(w.start_time) < WEEKS * 7 * DAY);

/** `workouts` va del más nuevo al más antiguo. */
export function whoseTurn(workouts: HevyWorkout[], kinds: Record<string, Kind>, now: number): Turn | null {
  const list = recent(workouts, now).filter((w) => kinds[w.id] && kinds[w.id] !== "mixed");
  const count = new Map<Group, number>();
  for (const w of list) count.set(kinds[w.id] as Group, (count.get(kinds[w.id] as Group) ?? 0) + 1);
  const groups = [...count]
    .filter(([, n]) => n >= 2)
    .map(([group]) => ({ group, days: daysSince(list.find((w) => kinds[w.id] === group)!.start_time, now) }))
    .sort((a, b) => b.days - a.days);
  if (groups.length === 0) return null;

  // Si casi siempre sigue el mismo orden, toca el que suele venir después del último.
  const last = kinds[list[0].id] as Group;
  const follows = list.flatMap((w, i) => (i > 0 && kinds[w.id] === last ? [kinds[list[i - 1].id] as Group] : []));
  const usual = groups.find(({ group }) => follows.length >= 3 && follows.filter((g) => g === group).length > follows.length / 2);
  // Pero si lo hizo ayer y hay otro más descansado, mejor el otro.
  const tired = usual && usual.days < 2 && groups.some((g) => g.days > usual.days);
  if (usual && !tired && groups.length > 1) return { groups: [usual, ...groups.filter((g) => g !== usual)], after: last };
  return { groups, after: null };
}

/** Días sin repetir algo, mientras entrena ese grupo, a partir de los cuales es que ya no lo hace. */
const DROPPED = 21;
const ids = (w: HevyWorkout) => new Set(w.exercises.map((e) => e.exercise_template_id));

/**
 * El entreno que toca repetir de ese grupo. Quien alterna dos (Pierna A y Pierna B) recibe
 * el que lleva más tiempo sin hacer, y no una mezcla de los dos.
 */
function base(list: HevyWorkout[]) {
  const families: { ids: Set<string>; all: HevyWorkout[] }[] = [];
  for (const w of list) {
    const mine = ids(w);
    const alike = families.find((f) => {
      const shared = [...mine].filter((id) => f.ids.has(id)).length;
      return shared >= Math.min(mine.size, f.ids.size) * 0.6;
    });
    if (alike) alike.all.push(w);
    else families.push({ ids: mine, all: [w] });
  }
  // Las sueltas no cuentan, salvo que no haya otra cosa. La última de la lista es la más olvidada.
  // Tampoco cuenta el que dejó de hacer: comparado con el último de ese grupo, no de hoy, por si vuelve de un parón.
  const newest = Date.parse(list[0].start_time);
  const real = families.filter((f) => f.all.length >= 2 && newest - Date.parse(f.all[0].start_time) <= DROPPED * DAY);
  return { family: (real.at(-1) ?? families[0]).all, alternates: real.length > 1 };
}

type Done = { days: number; sets: HevyWorkout["exercises"][number]["sets"]; top: number; reps: number };

/** Lo que se hizo de un ejercicio en cada sesión, de la más nueva a la más antigua. */
function history(workouts: HevyWorkout[], id: string, now: number): Done[] {
  return workouts.flatMap((w) => {
    const sets = w.exercises.filter((e) => e.exercise_template_id === id).flatMap((e) => e.sets).filter((s) => s.type !== "warmup");
    if (sets.length === 0) return [];
    const top = Math.max(0, ...sets.map((s) => s.weight_kg ?? 0));
    const atTop = sets.filter((s) => (s.weight_kg ?? 0) === top);
    return [{ days: daysSince(w.start_time, now), sets, top, reps: atTop.reduce((n, s) => n + (s.reps ?? 0), 0) / atTop.length }];
  });
}

const LB = 0.45359237;
/** El siguiente peso que hay en el gimnasio. */
export function heavier(kg: number, unit: Unit) {
  if (unit === "kg") return Number((kg + (kg >= 20 ? 2.5 : 1)).toFixed(2));
  const lb = Math.round(kg / LB);
  return Number(((lb + (lb >= 40 ? 5 : 2)) * LB).toFixed(2));
}

/** Por qué cambia un peso: se domina, hace mucho que no se hace o costó dos veces seguidas. Si costó solo una, se repite. */
export type Change = "ready" | "rusty" | "tough" | "repeat";

/** Reglas sencillas y a la vista, no una predicción. */
function changeOf([last, prev, older]: Done[], mode: Mode): Change | null {
  if (last.top === 0) return null;
  if (last.days >= 14) return "rusty";
  if (!prev || last.top !== prev.top || last.reps === 0) return null;
  // Un mal día lo tiene cualquiera: para bajar hacen falta dos seguidos.
  if (older?.top === last.top && prev.reps <= older.reps * 0.8 && last.reps <= older.reps * 0.8) return "tough";
  if (last.reps <= prev.reps * 0.8) return "repeat";
  return mode === "build" && last.reps >= prev.reps && last.reps >= 5 && last.sets.length >= prev.sets.length ? "ready" : null;
}

export type NextExercise = PlannedExercise & { change: Change | null; days: number };
export type NextSession = {
  exercises: NextExercise[];
  minutes: number;
  /** Cuándo hizo por última vez este entreno, y si va alternando varios del mismo grupo. */
  from: string;
  alternates: boolean;
};

type Data = { workouts: HevyWorkout[]; kinds: Record<string, Kind>; assisted: string[] };

/** Un ejercicio listo para la próxima vez: las series de la última, con el peso que toca. */
function prepare(e: HevyWorkout["exercises"][number], done: Done[], mode: Mode, unit: Unit, assisted: string[], most?: number): NextExercise {
  const id = e.exercise_template_id;
  const [last] = done;
  // En los asistidos el peso es ayuda, y cambiarlo haría lo contrario.
  let change = assisted.includes(id) ? null : changeOf(done, mode);
  const cut = change === "tough" ? 5 : last.days >= 90 ? 30 : last.days >= 28 ? 20 : 10;
  const weigh = (kg: number | null) =>
    !kg || !change || change === "repeat" ? kg : change === "ready" ? (kg === last.top ? heavier(kg, unit) : kg) : lighter(kg, cut, unit);
  const sets: PlannedSet[] = last.sets.slice(0, most).map((s) => ({
    type: s.type,
    weight_kg: weigh(s.weight_kg),
    reps: s.reps,
    distance_meters: s.distance_meters == null ? null : Math.round(s.distance_meters),
    duration_seconds: s.duration_seconds == null ? null : Math.round(s.duration_seconds),
  }));
  // Con pesos muy bajos no hay escalón más pequeño: entonces no baja.
  if (change && change !== "repeat" && Math.max(...sets.map((s) => s.weight_kg ?? 0)) === last.top) change = null;
  return { title: e.title, exercise_template_id: id, superset_id: e.superset_id ?? null, setsBefore: last.sets.length, weightBefore: last.top || null, sets, change, days: last.days };
}

/** `tip` es el ejercicio recomendado, si se ha añadido. */
export function planNext(
  { workouts, kinds, assisted }: Data,
  group: Group, mode: Mode, unit: Unit, now: number, tip?: Tip | null,
): NextSession | null {
  const all = recent(workouts, now);
  const mine = all.filter((w) => kinds[w.id] === group);
  if (mine.length === 0) return null;
  const { family, alternates } = base(mine);
  // El último de esa clase, más lo que casi siempre hace y ese día se saltó.
  const list = [...family[0].exercises];
  for (const e of family.flatMap((w) => w.exercises)) {
    const often = family.filter((w) => ids(w).has(e.exercise_template_id)).length >= family.length * 0.6;
    if (often && !list.some((x) => x.exercise_template_id === e.exercise_template_id)) list.push(e);
  }

  const exercises: NextExercise[] = [];
  let before = 0;
  const seen = new Set<string>();
  for (const e of list) {
    const id = e.exercise_template_id;
    if (seen.has(id)) continue;
    seen.add(id);
    const done = history(all, id, now);
    if (done.length === 0) continue;
    const [last] = done;
    if (last.days - daysSince(mine[0].start_time, now) > DROPPED) continue;
    before += last.sets.length;
    if (mode === "busy" && exercises.length === 3) continue;
    const ready = prepare(e, done, mode, unit, assisted, mode === "busy" ? Math.max(2, Math.ceil(last.sets.length / 2)) : undefined);
    exercises.push(mode === "busy" ? { ...ready, superset_id: null } : ready);
  }
  if (exercises.length === 0) return null;
  if (tip) exercises.push(tip.exercise);

  const lengths = family.map((w) => (Date.parse(w.end_time) - Date.parse(w.start_time)) / 60_000).filter((m) => m >= 10 && m <= 240).sort((a, b) => a - b);
  const usual = lengths.length ? lengths[Math.floor(lengths.length / 2)] : 0;
  const planned = exercises.reduce((n, e) => n + e.sets.length, 0);
  return { exercises, minutes: Math.round((usual * planned) / before / 5) * 5, from: family[0].start_time, alternates };
}

const TRAINS: Record<Group, string[]> = {
  push: ["Chest", "Shoulders", "Triceps"],
  pull: ["Back", "Biceps"],
  legs: ["Quads", "Hamstrings", "Glutes", "Calves"],
  upper: ["Chest", "Shoulders", "Triceps", "Back", "Biceps"],
  full: ["Chest", "Shoulders", "Back", "Quads", "Hamstrings", "Glutes"],
};
const LATELY = 28;
/** Menos de esto, comparado con el músculo que más trabaja, ya es dejarlo de lado. */
const LITTLE = 0.6;

export type Tip = { exercise: NextExercise; muscle: string; sets: number; top: string; topSets: number };

/**
 * Un ejercicio para el músculo de ese grupo que se está quedando atrás. Solo recomienda los que
 * la persona ya ha hecho alguna vez, y se compara con ella misma, no con una tabla.
 */
export function tipFor({ workouts, kinds, assisted, worked }: Data & { worked: Record<string, Worked> }, group: Group, mode: Mode, unit: Unit, now: number): Tip | null {
  const plan = planNext({ workouts, kinds, assisted }, group, mode, unit, now);
  // Con poco tiempo no se añade nada, y después de un parón primero hay que volver.
  if (!plan || mode === "busy" || daysSince(workouts[0].start_time, now) >= 14) return null;
  const lately = workouts.filter((w) => now - Date.parse(w.start_time) < LATELY * DAY);
  const direct = new Map<string, number>();
  const total = new Map<string, number>();
  const add = (map: Map<string, number>, key: string, n: number) => map.set(key, (map.get(key) ?? 0) + n);
  for (const e of lately.flatMap((w) => w.exercises)) {
    const on = worked[e.exercise_template_id];
    const sets = e.sets.filter((s) => s.type !== "warmup").length;
    if (!on) continue;
    add(direct, on.main, sets);
    add(total, on.main, sets);
    // El press de banca también cansa el tríceps, aunque no sea lo principal.
    for (const m of on.also) add(total, m, sets / 2);
  }
  const n = (map: Map<string, number>, muscle: string) => map.get(muscle) ?? 0;
  const muscles = TRAINS[group];
  const top = muscles.reduce((a, b) => (n(direct, b) > n(direct, a) ? b : a));
  const most = Math.max(...muscles.map((m) => n(total, m)));
  const behind = muscles
    .filter((m) => n(direct, m) <= n(direct, top) * LITTLE && n(total, m) <= most * LITTLE)
    .sort((a, b) => n(total, a) - n(total, b));

  for (const muscle of behind) {
    const options = new Map<string, { exercise: HevyWorkout["exercises"][number]; times: number }>();
    for (const e of workouts.flatMap((w) => w.exercises)) {
      const id = e.exercise_template_id;
      if (worked[id]?.main !== muscle || plan.exercises.some((x) => x.exercise_template_id === id)) continue;
      options.set(id, { exercise: options.get(id)?.exercise ?? e, times: (options.get(id)?.times ?? 0) + 1 });
    }
    // El que mejor conoce de los que ahora casi no hace.
    for (const { exercise } of [...options.values()].sort((a, b) => b.times - a.times)) {
      const done = history(workouts, exercise.exercise_template_id, now);
      if (done.length === 0 || done.filter((d) => d.days < LATELY).length > 2) continue;
      return { exercise: { ...prepare(exercise, done, mode, unit, assisted, 3), superset_id: null }, muscle, sets: n(direct, muscle), top, topSets: n(direct, top) };
    }
  }
  return null;
}
