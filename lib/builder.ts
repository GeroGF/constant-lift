// La sesión como la deja la persona: la que se propone, con lo que ha añadido, cambiado o quitado.
// La página y el servidor la montan igual, así que lo que se ve es lo que se guarda.
import { pairUp, type Unit } from "./comeback";
import { exerciseFor, muscleOf, optionsFor, starterFor, type Full } from "./gaps";
import { planNext, type Group, type Mode, type NextExercise, type NextSession } from "./next";

/** Siempre códigos de ejercicios de Hevy, nunca pesos ni textos. En `swap`, el de antes y el nuevo. */
export type Edits = { add: string[]; drop: string[]; swap: Record<string, string>; /** La semana suave del atascado. */ soft: boolean };
export const NO_EDITS: Edits = { add: [], drop: [], swap: {}, soft: false };

export type Built = Omit<NextSession, "exercises"> & {
  exercises: (NextExercise & { /** El que había en ese sitio: sigue siendo el mismo hueco aunque se cambie. */ from: string; added?: boolean; /** El nombre del que se ha cambiado. */ swapped?: string })[];
  dropped: { id: string; title: string }[];
};

const MOST = 12;
const isId = (v: unknown): v is string => typeof v === "string" && /^[\w-]{1,64}$/.test(v);

/** Lo que llega del navegador, sin fiarse. */
export function readEdits(raw: unknown): Edits | null {
  const r = raw as Edits | null;
  if (!r || typeof r !== "object" || !Array.isArray(r.add) || !Array.isArray(r.drop) || !r.swap || typeof r.swap !== "object") return null;
  const swap = Object.entries(r.swap);
  if ([r.add, r.drop, swap].some((list) => list.length > MOST) || ![...r.add, ...r.drop, ...swap.flat()].every(isId)) return null;
  return { add: [...r.add], drop: [...r.drop], swap: Object.fromEntries(swap), soft: r.soft === true };
}

export function build(data: Full, group: Group, mode: Mode, unit: Unit, now: number, edits: Edits = NO_EDITS): Built | null {
  const base = planNext(data, group, mode, unit, now, edits.soft) ?? (group === "push" || group === "pull" || group === "legs" ? starterFor(data, group, unit, now) : null);
  if (!base) return null;
  const taken = new Set(base.exercises.map((e) => e.exercise_template_id));
  const exercises: Built["exercises"] = [];
  const dropped: Built["dropped"] = [];
  for (const e of base.exercises) {
    const from = e.exercise_template_id;
    if (edits.drop.includes(from)) {
      dropped.push({ id: from, title: e.title });
      continue;
    }
    const to = Object.hasOwn(edits.swap, from) ? edits.swap[from] : null;
    const other = to && !taken.has(to) ? exerciseFor(data, to, mode, unit, now, Math.max(2, e.sets.length)) : null;
    if (other) taken.add(to!);
    exercises.push(other ? { ...other, from, swapped: e.title } : { ...e, from });
  }
  for (const id of edits.add) {
    const extra = taken.has(id) ? null : exerciseFor(data, id, mode, unit, now);
    if (!extra) continue;
    taken.add(id);
    // El core, lo último: cansado, los ejercicios grandes salen peor y son menos seguros.
    const core = (x: { exercise_template_id: string }) => muscleOf(data, x.exercise_template_id) === "Core";
    let at = exercises.length;
    if (!core(extra)) while (at > 0 && core(exercises[at - 1])) at--;
    exercises.splice(at, 0, { ...extra, from: id, added: true });
  }
  const count = (list: NextExercise[]) => list.reduce((n, e) => n + e.sets.length, 0);
  // Lo suyo, al ritmo que lleva. Lo añadido es un ejercicio pequeño: se descansa menos, y en el core aún menos.
  const own = (base.minutes * count(exercises.filter((e) => !e.added))) / count(base.exercises);
  const extra = exercises.filter((e) => e.added).reduce((n, e) => n + e.sets.length * (muscleOf(data, e.exercise_template_id) === "Core" ? 1.5 : 2.5), 0);
  const minutes = Math.round((own + extra) / 5) * 5;
  return { ...base, exercises: pairUp(exercises), dropped, minutes: exercises.length && base.minutes ? Math.max(5, minutes) : 0 };
}

/** El siguiente ejercicio del mismo músculo para ese hueco. Al acabar la lista vuelve al del principio. Nada si no hay otro. */
export function another(data: Full, plan: Built, from: string, now: number): string | null {
  const at = plan.exercises.find((e) => e.from === from)!;
  const muscle = muscleOf(data, from);
  if (!muscle) return null;
  const others = new Set([...plan.exercises.filter((e) => e !== at).flatMap((e) => [e.exercise_template_id, e.from]), ...plan.dropped.map((d) => d.id), ...(at.added ? [] : [from])]);
  const list = [...(at.added ? [] : [from]), ...optionsFor(data, muscle, now, others)];
  return list.length > 1 ? list[(list.indexOf(at.exercise_template_id) + 1) % list.length] : null;
}
