// Lo que enseñan los parones de antes: con cuánta fuerza volvió la persona y cuánto tardó en recuperarla.
// Con eso se ajusta el peso de la vuelta, siempre con límites: poco hacia arriba y algo más hacia abajo.
import { suggestedCut } from "./comeback";
import type { HevyWorkout } from "./hevy";
import { pastBreaks } from "./rhythm";

const DAY = 86_400_000;
/** Cuánto se busca hacia atrás lo que hacía antes de parar, y hacia delante cómo le fue al volver. */
const BEFORE = 35;
const FIRST = 21;
const AFTER = 60;
/** Con menos ejercicios repetidos, un mal día parecería una lección. */
const ENOUGH = 2;
const EASIER = 10;
const HARDER = 5;
const SAME = 0.975;

export type Lesson = {
  /** Los días que duró aquel parón. */
  days: number;
  /** Con qué parte de su fuerza volvió, de 0 a 1. */
  share: number;
  /** Los días que tardó en estar como antes, o nada si volvió igual, no llegó o no se sabe. */
  back: number | null;
};

const median = (list: number[]) => {
  const sorted = [...list].sort((a, b) => a - b);
  const half = sorted.length / 2;
  return sorted.length % 2 ? sorted[Math.floor(half)] : (sorted[half - 1] + sorted[half]) / 2;
};

/** La fuerza de un ejercicio en un número: su mejor serie, contando peso y repeticiones. */
function strength(e: HevyWorkout["exercises"][number]) {
  return Math.max(0, ...e.sets.filter((s) => s.type !== "warmup" && s.weight_kg && s.reps).map((s) => s.weight_kg! * (1 + Math.min(s.reps!, 12) / 30)));
}

/** Lo que pasó en cada parón pasado. `workouts` va del más nuevo al más antiguo. */
export function lessons(workouts: HevyWorkout[], assisted: string[]): Lesson[] {
  const skip = new Set(assisted);
  return pastBreaks(workouts.map((w) => w.start_time)).flatMap((gap) => {
    const from = Date.parse(gap.from);
    const to = Date.parse(gap.to);
    // Lo último que hizo de cada ejercicio antes de parar; en `workouts` lo más nuevo va primero.
    const before = new Map<string, number>();
    for (const w of workouts) {
      const at = Date.parse(w.start_time);
      if (at > from || at < from - BEFORE * DAY) continue;
      for (const e of w.exercises) {
        const kg = strength(e);
        if (kg > 0 && !skip.has(e.exercise_template_id) && !before.has(e.exercise_template_id)) before.set(e.exercise_template_id, kg);
      }
    }
    const first = new Map<string, number>();
    const back = new Map<string, number>();
    for (const w of [...workouts].reverse()) {
      const days = (Date.parse(w.start_time) - to) / DAY;
      if (days < 0 || days > AFTER) continue;
      for (const e of w.exercises) {
        const id = e.exercise_template_id;
        const kg = strength(e);
        if (!before.has(id) || kg === 0) continue;
        const share = kg / before.get(id)!;
        if (!first.has(id) && days <= FIRST) first.set(id, share);
        if (first.has(id) && !back.has(id) && share >= SAME) back.set(id, Math.round(days));
      }
    }
    if (first.size < ENOUGH) return [];
    const recovered = [...first.keys()].filter((id) => back.has(id)).length > first.size / 2;
    // Los que no llegaron cuentan como los más lentos.
    const wait = [...first.keys()].map((id) => back.get(id) ?? Infinity);
    const share = Math.min(1, median([...first.values()]));
    return [{ days: gap.days, share, back: recovered && share < SAME ? Math.ceil(median(wait)) : null }];
  });
}

/** El parón más parecido en duración: ni la mitad ni el doble. Entre dos iguales, el más reciente. */
export function lessonFor(list: Lesson[], daysOff: number): Lesson | null {
  const far = (l: Lesson) => Math.abs(Math.log(l.days / Math.max(1, daysOff)));
  return list.filter((l) => far(l) <= Math.log(2)).sort((a, b) => far(a) - far(b))[0] ?? null;
}

/** Cuánto peso quitar: lo prudente de siempre, movido a medias hacia lo que pasó la otra vez. */
export function learnedCut(list: Lesson[], daysOff: number): number {
  const at = (days: number) => {
    const usual = suggestedCut(days);
    const lesson = lessonFor(list, days);
    if (!lesson) return usual;
    const middle = Math.round((usual + (1 - lesson.share) * 100) / 2 / 5) * 5;
    return Math.max(5, usual - HARDER, Math.min(usual + EASIER, middle));
  };
  // Más días fuera nunca piden más peso que menos días.
  let cut = at(daysOff);
  for (let d = Math.min(daysOff, 90) - 1; d >= 1; d--) cut = Math.max(cut, at(d));
  return cut;
}
