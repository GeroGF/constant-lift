// Hevy guarda los entrenos, no los motivos: un descanso a propósito y una falta
// se ven igual. Estas marcas son lo que la persona nos cuenta de cada día.
import { addDays, dayKey } from "./calendar";

export const REASONS = {
  rest: "Planned rest",
  trained: "Trained, not logged",
  sick: "Sick or injured",
  holiday: "Holiday",
} as const;
export type Reason = keyof typeof REASONS;
export type Marks = Record<string, Reason>;

const parseKey = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export function parseMarks(raw: string | null): Marks {
  try {
    const data = JSON.parse(raw ?? "{}");
    return Object.fromEntries(
      Object.entries(data).filter(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === "string" && Object.hasOwn(REASONS, v)),
    ) as Marks;
  } catch {
    return {};
  }
}

/** Los días seguidos sin entreno alrededor de uno, sin pasar de hoy. */
export function emptyRun(day: string, trained: Set<string>, first: string, today: string) {
  if (trained.has(day)) return [];
  const run = [day];
  for (let k = dayKey(addDays(parseKey(day), -1)); k > first && !trained.has(k); k = dayKey(addDays(parseKey(k), -1))) run.unshift(k);
  for (let k = dayKey(addDays(parseKey(day), 1)); k <= today && !trained.has(k); k = dayKey(addDays(parseKey(k), 1))) run.push(k);
  return run;
}

/** Marca varios días a la vez; `null` los desmarca. */
export function setMarks(marks: Marks, days: string[], reason: Reason | null): Marks {
  const next = { ...marks };
  for (const d of days) {
    if (reason) next[d] = reason;
    else delete next[d];
  }
  return next;
}

/** Marca vacaciones desde un día hasta la víspera de la vuelta. */
export function markHoliday(marks: Marks, from: string, back: string): Marks {
  const next = { ...marks };
  for (let k = from; next[k] === "holiday"; k = dayKey(addDays(parseKey(k), 1))) delete next[k];
  for (let k = from, i = 0; k < back && i < 366; k = dayKey(addDays(parseKey(k), 1)), i++) next[k] = "holiday";
  return next;
}

/** Días sin entrenar que cuentan: se quitan los que tienen una explicación. */
export function unexplainedDays(daysOff: number, lastWorkout: string, today: string, marks: Marks) {
  const since = Object.entries(marks).filter(([k]) => k > lastWorkout && k <= today);
  const lastTrained = since.filter(([, r]) => r === "trained").map(([k]) => k).sort().pop();
  const base = lastTrained
    ? Math.round((parseKey(today).getTime() - parseKey(lastTrained).getTime()) / 86_400_000)
    : daysOff;
  const excused = since.filter(([k, r]) => r !== "trained" && k > (lastTrained ?? lastWorkout)).length;
  return Math.max(0, base - excused);
}

/**
 * El objetivo de una semana, según los días que quedaban libres para entrenar.
 * Descansar 3 días es parte de entrenar 4: solo baja si ya no caben los entrenos.
 */
export function weekTarget(usual: number, excused: number) {
  return Math.min(usual, 7 - excused);
}
