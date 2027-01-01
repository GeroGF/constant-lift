// La próxima sesión: qué grupo toca, con qué ejercicios y con cuánto peso. Todo sale de los
// entrenos de la persona. Solo se propone algo nuevo si no tiene nada para un músculo, y ella decide.
import { pairUp, ramp, usualCount, warmupFor, type PlannedExercise, type PlannedSet } from "./comeback";
import { learnGym, type Gym, type Unit } from "./gym";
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
export const GROUPS: Group[] = ["push", "pull", "legs", "upper", "full", "core"];

export type Turn = {
  /** Los grupos que entrena, con los días que lleva cada uno. El que toca va primero. */
  groups: { group: Group; days: number }[];
  /** Detrás de cuál suele ir, o nada si se elige por ser el que más ha descansado. */
  after: Group | null;
};

/** Un parón cuenta como dos semanas: quien vuelve después de meses también encuentra lo que hacía. */
const PAUSE = 14 * DAY;
function recent(workouts: HevyWorkout[], now: number) {
  let left = WEEKS * 7 * DAY;
  let after = now;
  return workouts.slice(0, RECENT).filter((w) => {
    const start = Date.parse(w.start_time);
    left -= Math.min(after - start, PAUSE);
    after = start;
    return left > 0;
  });
}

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
  // Un día de core es corto y cabe cualquier día: no le quita el turno a los demás.
  if (groups.length > 1 && groups[0].group === "core") groups.push(groups.shift()!);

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
export function history(workouts: HevyWorkout[], id: string, now: number): Done[] {
  const done = workouts.flatMap((w): Done[] => {
    const sets = w.exercises.filter((e) => e.exercise_template_id === id).flatMap((e) => e.sets).filter((s) => s.type !== "warmup");
    if (sets.length === 0) return [];
    const top = Math.max(0, ...sets.map((s) => s.weight_kg ?? 0));
    const atTop = sets.filter((s) => (s.weight_kg ?? 0) === top);
    return [{ days: daysSince(w.start_time, now), sets, top, reps: atTop.reduce((n, s) => n + (s.reps ?? 0), 0) / atTop.length }];
  });
  // Fuera lo que no dice nada de un entreno normal, siempre que haya otros con los que compararlo.
  const usual = done.filter((d, i) => {
    const others = done.slice(i + 1, i + 7).filter((o) => o.top > 0).map((o) => o.top).sort((a, b) => a - b);
    if (d.top === 0 || others.length < 2) return true;
    const middle = others[Math.floor(others.length / 2)];
    // Un cero de más o de menos al apuntar.
    if (d.top > middle * 2 || d.top < middle * 0.3) return false;
    // Un intento de máximo: una sola serie de una o dos repeticiones, con más peso que nunca.
    const atTop = topReps(d);
    return !(atTop.length === 1 && atTop[0] <= 2 && d.top > Math.max(...others) * 1.03);
  });
  return usual.length ? usual : done;
}

/** Días sin hacerlo que ya son demasiados. Quien alterna varios deja pasar más tiempo entre uno y otro, y eso no es un parón. */
function tooLong(done: Done[]) {
  const gaps = done.slice(1, 9).map((d, i) => d.days - done[i].days).sort((a, b) => a - b);
  return gaps.length < 2 ? 14 : Math.min(28, Math.max(14, Math.ceil(gaps[Math.floor((gaps.length - 1) / 2)] * 1.5)));
}

/**
 * Quien vuelve de un parón, o empezó con la sesión fácil, no parte de cero: en dos o tres sesiones
 * recupera lo que hacía antes. Cada una sube solo si la anterior salió bien.
 */
function wayBack(e: HevyWorkout["exercises"][number], done: Done[], gym: Gym) {
  const [last] = done;
  const long = tooLong(done);
  if (last.days >= long) return null;
  const at = done.findIndex((d, i) => {
    const old = done[i + 1];
    if (i > 5 || !old) return false;
    const gap = old.days - d.days;
    return gap >= long || (gap >= 5 && old.sets.length > 1 && d.sets.length <= Math.ceil(old.sets.length / 2) && d.top < old.top);
  });
  if (at === -1) return null;
  const before = done[at + 1];
  const gap = before.days - done[at].days;
  const share = before.top > 0 ? last.top / before.top : last.sets.length < before.sets.length ? 0.9 : 1;
  // Ya está donde estaba, o la última le costó y toca repetirla.
  if (share > 0.985 || (before.reps > 0 && lowest(last) < lowest(before) * 0.7)) return null;
  // Con pesos pequeños no hay escalones entre medias: entonces se pasa al siguiente.
  const left = ramp(gap, before.top > 0 ? done[at].top / before.top : undefined).filter((s) => s === 1 || (before.top > 0 && gym.down(e, before.top, (1 - s) * 100, true) > last.top + 0.01));
  return { before, share: left[0], step: at + 2, of: at + 1 + left.length };
}

/**
 * Qué cambia y por qué. Se avanza primero en repeticiones (`more`, o `weak` si solo falta la serie más
 * floja) y, al llegar arriba, en peso (`ready`). Baja si hace mucho que no se hace (`rusty`) o costó dos
 * veces seguidas (`tough`); si costó solo una, se repite. `reset` es la semana suave de lo que está atascado
 * y `new`, un ejercicio que no ha hecho nunca. `back`, los pasos para recuperar lo de antes de un parón.
 */
export type Change = "ready" | "more" | "weak" | "rusty" | "tough" | "repeat" | "reset" | "new" | "back";

const topReps = (d: Done) => d.sets.filter((s) => (s.weight_kg ?? 0) === d.top).map((s) => s.reps ?? 0);
const lowest = (d: Done) => Math.min(...topReps(d));
/**
 * Hasta dónde subir las repeticiones antes de poner más peso, según con cuántas se empezó. Si el siguiente
 * peso está lejos (de 10 a 12 kg es un 20 %), hacen falta más, para no quedarse corto al subir.
 */
function goalFor(from: number, bodyweight: boolean, jump: number) {
  if (bodyweight) return 20;
  const usual = Math.min(15, from + (from <= 5 ? 1 : from < 10 ? 2 : 3));
  return Math.max(from, usual, Math.min(20, from + Math.min(6, Math.round(jump * 35))));
}

/** Reglas sencillas y a la vista, no una predicción. */
function changeOf(done: Done[], mode: Mode, assisted: boolean, jump: number): { change: Change; from: number } | null {
  const [last, prev, older] = done;
  const low = lowest(last);
  const same = done.findIndex((d) => d.top !== last.top);
  const run = same === -1 ? done : done.slice(0, same);
  const from = Math.min(lowest(run.at(-1)!), low);
  const say = (change: Change) => ({ change, from });
  if (last.top > 0 && !assisted) {
    if (last.days >= tooLong(done)) return say("rusty");
    // Un mal día lo tiene cualquiera: para bajar hacen falta dos seguidos.
    if (older && last.top === prev.top && older.top === last.top && last.reps > 0 && prev.reps <= older.reps * 0.8 && last.reps <= older.reps * 0.8) return { change: "tough", from: Math.round(older.reps) };
    if (prev && last.top === prev.top && last.reps > 0 && last.reps <= prev.reps * 0.8) return say("repeat");
  }
  if (mode === "busy" || low < 3 || last.days >= tooLong(done)) return null;
  // Sin prisa hacen falta dos veces iguales; para progresar, con la última basta.
  const held = prev && prev.top === last.top;
  if (held && (last.reps < prev.reps - 0.4 || last.sets.length < prev.sets.length)) return null;
  if (mode === "keep" && (!held || last.reps > prev.reps + 0.4)) return null;
  if (low >= goalFor(from, last.top === 0, jump)) return last.top > 0 && !assisted ? say("ready") : null;
  return say(topReps(last).every((r) => r === low) ? "more" : "weak");
}

export type NextExercise = PlannedExercise & { change: Change | null; days: number; /** El que hizo la última vez en su lugar, si los alterna. */ instead?: string; /** Nuevo y con peso: cuánto, lo elige ella. */ free?: boolean };
export type NextSession = {
  exercises: NextExercise[];
  minutes: number;
  /** Cuándo hizo por última vez este entreno, y si va alternando varios del mismo grupo. */
  from: string;
  alternates: boolean;
  /** El ejercicio que más tiempo lleva sin mejorar, y la semana suave que se propone. */
  stuck: Stuck | null;
  /** Si está volviendo de un parón, por qué sesión va. */
  back: { step: number; of: number } | null;
  /** Un día para empezar con lo que no entrena. */
  starter?: boolean;
};
export type Stuck = { id: string; title: string; weeks: number; kg: number; reps: number; /** Otro del mismo músculo que ya hacía, por si prefiere cambiar. */ swap?: NextExercise };

export type Data = { workouts: HevyWorkout[]; kinds: Record<string, Kind>; assisted: string[]; worked?: Record<string, Worked> };

/** Las series de la última vez. Si aquel día hizo menos de las que suele, con el mismo peso, se completan. */
function usualSets(done: Done[]) {
  const [last, prev] = done;
  const missing = prev && last.top <= prev.top ? usualCount(done.slice(1).map((d) => d.sets.length)) - last.sets.length : 0;
  return missing > 0 ? [...last.sets, ...Array.from({ length: missing }, () => last.sets.at(-1)!)] : last.sets;
}

/** Un ejercicio listo para la próxima vez: las series de la última, con las repeticiones y el peso que tocan. */
export function prepare(e: HevyWorkout["exercises"][number], done: Done[], mode: Mode, gym: Gym, assisted: string[], most?: number): NextExercise {
  const id = e.exercise_template_id;
  const [last] = done;
  const back = assisted.includes(id) ? null : wayBack(e, done, gym);
  if (back) {
    const { before, share } = back;
    const near = (kg: number) => Math.max(gym.down(e, kg, (1 - share) * 100, true), Math.min(kg, last.top));
    const sets = before.sets.slice(0, most).map((s): PlannedSet => ({
      type: s.type, weight_kg: s.weight_kg ? near(s.weight_kg) : s.weight_kg, reps: s.reps,
      distance_meters: s.distance_meters == null ? null : Math.round(s.distance_meters),
      duration_seconds: s.duration_seconds == null ? null : Math.round(s.duration_seconds),
    }));
    return { title: e.title, exercise_template_id: id, superset_id: e.superset_id ?? null, setsBefore: before.sets.length, weightBefore: before.top || null, sets, change: "back", days: last.days };
  }
  // En los asistidos el peso es ayuda, y cambiarlo haría lo contrario.
  const next = changeOf(done, mode, assisted.includes(id), last.top > 0 ? gym.up(e, last.top) / last.top - 1 : 0);
  let change = next?.change ?? null;
  const cut = change === "tough" ? 5 : last.days >= 90 ? 30 : last.days >= 28 ? 20 : 10;
  const weigh = (kg: number | null) => {
    if (!kg) return kg;
    if (change === "ready") return kg === last.top ? gym.up(e, kg) : kg;
    return change === "tough" || change === "rusty" ? gym.down(e, kg, cut) : kg;
  };
  const low = lowest(last);
  const weak = last.sets.findIndex((s) => (s.weight_kg ?? 0) === last.top && s.reps === low);
  const count = (s: Done["sets"][number], i: number) => {
    if (!s.reps || (s.weight_kg ?? 0) !== last.top) return s.reps;
    if (change === "more" || (change === "weak" && i === weak)) return s.reps + 1;
    // Con más peso se vuelve a las repeticiones del principio; con menos, a las de antes de atascarse.
    if (change === "ready") return next!.from;
    return change === "tough" ? Math.max(s.reps, next!.from) : s.reps;
  };
  const kept = usualSets(done).slice(0, most);
  if (change === "weak" && weak >= kept.length) change = null;
  const sets: PlannedSet[] = kept.map((s, i) => ({
    type: s.type,
    weight_kg: weigh(s.weight_kg),
    reps: count(s, i),
    distance_meters: s.distance_meters == null ? null : Math.round(s.distance_meters),
    duration_seconds: s.duration_seconds == null ? null : Math.round(s.duration_seconds),
  }));
  // Con pesos muy bajos no hay escalón más pequeño: entonces no baja.
  if ((change === "tough" || change === "rusty") && Math.max(...sets.map((s) => s.weight_kg ?? 0)) === last.top) change = null;
  return { title: e.title, exercise_template_id: id, superset_id: e.superset_id ?? null, setsBefore: last.sets.length, weightBefore: last.top || null, sets, change, days: last.days };
}

/** Semanas sin mejorar a partir de las cuales un ejercicio está atascado, y veces que se ha intentado. */
const STUCK_DAYS = 28;
const TRIES = 4;
/** Peso y repeticiones en un solo número, para saber si una sesión fue mejor que otra. */
const strength = (d: Done) => d.top * (1 + Math.max(...topReps(d)) / 30);

/** Cuántas semanas lleva sin mejorar, o nada si va bien. */
function stuckFor(all: Done[]) {
  // Un parón no es un atasco: se cuenta desde que se volvió.
  const pause = all.findIndex((d, i) => all[i + 1] && all[i + 1].days - d.days >= 21);
  const done = pause === -1 ? all : all.slice(0, pause + 1);
  const [last] = done;
  if (last.top === 0 || last.reps === 0 || last.days >= tooLong(all)) return 0;
  // La última vez que se superó todo lo anterior. Si nunca, desde la primera que se conoce.
  let since = done.length - 1;
  for (let i = done.length - 2, best = strength(done.at(-1)!); i >= 0; i--) {
    if (strength(done[i]) > best * 1.005) {
      best = strength(done[i]);
      since = i;
    }
  }
  const lower = strength(last) < strength(done[since]) * 0.9;
  return !lower && since >= TRIES && done[since].days >= STUCK_DAYS ? Math.floor(done[since].days / 7) : 0;
}

/**
 * Quien alterna un hueco (un día aperturas, otro laterales, otro fondos) recibe el que lleva más tiempo sin
 * hacer, no el de la última vez. Solo cuenta lo que se deja y se retoma: lo que se cambió para siempre, no.
 */
function rotate(family: HevyWorkout[]) {
  const swaps = new Map<string, HevyWorkout["exercises"][number]>();
  if (family.length < 4) return swaps;
  const sets = family.map(ids);
  const when = (id: string) => sets.flatMap((s, i) => (s.has(id) ? [i] : []));
  const takesTurns = (id: string) => {
    const at = when(id);
    return at.length >= 2 && at.length < family.length * 0.6 && at.some((n, i) => i > 0 && n - at[i - 1] > 1);
  };
  const newest = Date.parse(family[0].start_time);
  const waiting = [...new Set(sets.slice(1).flatMap((s) => [...s]))]
    .filter((id) => !sets[0].has(id) && takesTurns(id) && newest - Date.parse(family[when(id)[0]].start_time) <= TURNS * DAY)
    .sort((a, b) => when(b)[0] - when(a)[0]);
  for (const e of family[0].exercises) {
    const id = e.exercise_template_id;
    if (!takesTurns(id) || sets[1].has(id) || swaps.has(id)) continue;
    const next = waiting.shift();
    if (!next) break;
    swaps.set(id, family[when(next)[0]].exercises.find((x) => x.exercise_template_id === next)!);
  }
  return swaps;
}
/** Más días que esto sin hacerlo ya no es alternar. */
const TURNS = 28;
/** El último mes, para contar series. */
export const LATELY = 28;

/** Ejercicios de un músculo que ya ha hecho, del que mejor conoce al que menos, con los días que lleva sin hacer cada uno. */
export function known(workouts: HevyWorkout[], worked: Record<string, Worked>, muscle: string, now: number) {
  const found = new Map<string, { exercise: HevyWorkout["exercises"][number]; times: number; days: number }>();
  for (const w of workouts) for (const e of w.exercises) {
    const id = e.exercise_template_id;
    if (worked[id]?.main !== muscle || !e.sets.some((s) => s.type !== "warmup")) continue;
    const old = found.get(id);
    found.set(id, { exercise: old?.exercise ?? e, times: (old?.times ?? 0) + 1, days: old?.days ?? daysSince(w.start_time, now) });
  }
  return [...found.values()].sort((a, b) => b.times - a.times);
}

/** `soft` es la semana suave del ejercicio atascado. */
export function planNext(
  { workouts, kinds, assisted, worked }: Data,
  group: Group, mode: Mode, unit: Unit, now: number, soft = false,
): NextSession | null {
  const all = recent(workouts, now);
  const gym = learnGym(workouts.slice(0, RECENT), unit);
  const mine = all.filter((w) => kinds[w.id] === group);
  if (mine.length === 0) return null;
  const { family, alternates } = base(mine);
  // El último de esa clase, más lo que casi siempre hace y ese día se saltó.
  const turns = rotate(family);
  const replaced = new Map([...turns].map(([id, e]) => [e.exercise_template_id, family[0].exercises.find((x) => x.exercise_template_id === id)!.title]));
  const list = family[0].exercises.map((e) => { const other = turns.get(e.exercise_template_id); return other ? { ...other, superset_id: null } : e; });
  const has = (w: HevyWorkout, id: string) => w.exercises.some((x) => x.exercise_template_id === id);
  for (const e of family.flatMap((w) => w.exercises)) {
    const id = e.exercise_template_id;
    // Si lleva tres veces seguidas sin hacerlo, no se le olvidó: lo dejó.
    const often = family.slice(0, 3).some((w) => has(w, id)) && family.filter((w) => has(w, id)).length >= family.length * 0.6;
    if (!often || list.some((x) => x.exercise_template_id === id)) continue;
    // Su superserie era de otro día: aquí se juntaría con quien no toca.
    const mine = { ...e, superset_id: null };
    // ¿Hizo otro del mismo músculo en su lugar? Uno que nunca hace junto a este.
    const at = worked?.[id] ? list.findIndex((x) => worked[x.exercise_template_id]?.main === worked[id].main && !family.some((w) => has(w, id) && has(w, x.exercise_template_id))) : -1;
    if (at !== -1) {
      // Dos veces seguidas es que ha cambiado. Una, que la máquina estaba ocupada: vuelve el suyo, y no los dos.
      if (family.length > 1 && has(family[1], list[at].exercise_template_id)) continue;
      replaced.set(id, list[at].title);
      list[at] = mine;
      continue;
    }
    // Lo que se saltó vuelve a su sitio: la banca no va al final porque un día no la hiciera.
    const order = family.find((w) => has(w, id))!.exercises.map((x) => x.exercise_template_id);
    const after = list.findIndex((x) => order.indexOf(x.exercise_template_id) > order.indexOf(id));
    list.splice(after === -1 ? list.length : after, 0, mine);
  }

  const exercises: NextExercise[] = [];
  let stuck = null as Stuck | null;
  let back = null as NextSession["back"];
  let before = 0;
  const seen = new Set<string>();
  for (const e of list) {
    const id = e.exercise_template_id;
    if (seen.has(id)) continue;
    seen.add(id);
    const done = history(all, id, now);
    if (done.length === 0) continue;
    const [last] = done;
    if (last.days - daysSince(mine[0].start_time, now) > (replaced.has(id) ? TURNS : DROPPED)) continue;
    before += wayBack(e, done, gym)?.before.sets.length ?? usualSets(done).length;
    if (mode === "busy" && exercises.length === 3) continue;
    const ready = prepare(e, done, mode, gym, assisted, mode === "busy" ? Math.max(2, Math.ceil(usualSets(done).length / 2)) : undefined);
    if (ready.change === "back") {
      const { step, of } = wayBack(e, done, gym)!;
      if (!back || of - step > back.of - back.step) back = { step, of };
    }
    const weeks = mode === "busy" || ready.change === "back" || assisted.includes(id) || ready.change === "tough" ? 0 : stuckFor(done);
    if (weeks > (stuck?.weeks ?? 0)) stuck = { id, title: e.title, weeks, kg: gym.down(e, last.top, 10), reps: lowest(last) + 2 };
    const latest = all.flatMap((w) => w.exercises).find((x) => x.exercise_template_id === id)!;
    const warmup = assisted.includes(id) ? [] : warmupFor(latest.sets, Math.max(0, ...ready.sets.map((s) => s.weight_kg ?? 0)));
    exercises.push({ ...ready, warmup, ...(replaced.has(id) && { instead: replaced.get(id) }), ...(mode === "busy" && { superset_id: null }) });
  }
  if (exercises.length === 0) return null;
  if (stuck) {
    const { id, kg, reps } = stuck;
    const at = exercises.findIndex((e) => e.exercise_template_id === id);
    const old = exercises[at];
    const [last] = history(all, id, now);
    // Con pesos muy bajos no hay escalón más pequeño: no hay semana suave que proponer.
    const other = worked?.[id] && known(workouts, worked, worked[id].main, now).find((k) => k.times >= 3 && k.days >= LATELY && k.days <= 365 && !list.some((x) => x.exercise_template_id === k.exercise.exercise_template_id));
    if (other) {
      const done = history(workouts, other.exercise.exercise_template_id, now);
      stuck.swap = { ...prepare(other.exercise, done, mode, gym, assisted, last.sets.length), superset_id: null };
    }
    if (kg >= last.top) stuck = null;
    else if (soft) {
      exercises[at] = {
        ...old, change: "reset",
        sets: old.sets.map((s, k) => {
          const was = last.sets[k] ?? last.sets.at(-1)!;
          return (was.weight_kg ?? 0) === last.top ? { ...s, weight_kg: kg, reps } : { ...s, weight_kg: was.weight_kg ? Math.min(was.weight_kg, kg) : was.weight_kg, reps: was.reps };
        }),
      };
    }
  }

  const lengths = family.map((w) => (Date.parse(w.end_time) - Date.parse(w.start_time)) / 60_000).filter((m) => m >= 10 && m <= 240).sort((a, b) => a - b);
  const usual = lengths.length ? lengths[Math.floor(lengths.length / 2)] : 0;
  const planned = exercises.reduce((n, e) => n + e.sets.length, 0);
  return { exercises: pairUp(exercises), minutes: Math.round((usual * planned) / before / 5) * 5, from: family[0].start_time, alternates, stuck, back };
}
