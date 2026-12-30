// Hevy guarda los entrenos, no los motivos: un descanso a propósito y una falta
// se ven igual. Estas marcas son lo que la persona nos cuenta de cada día.
import { addDays, dayKey } from "./calendar";

export const REASONS = ["rest", "trained", "sick", "holiday"] as const;
export type Reason = (typeof REASONS)[number];
export type Marks = Record<string, Reason>;

const parseKey = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export function parseMarks(raw: string | null): Marks {
  try {
    const data = JSON.parse(raw ?? "{}");
    return Object.fromEntries(
      Object.entries(data).filter(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === "string" && (REASONS as readonly string[]).includes(v)),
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

/** Desde cuántos días sin entrenar se vuelve poco a poco, aunque el parón esté explicado. */
export const COME_BACK = 10;

/** Los días de verdad sin entrenar y el motivo que más pesa en ellos. `lastWorkout` es el día del último entreno de Hevy. */
export function timeAway(daysOff: number, lastWorkout: string, today: string, marks: Marks): { days: number; reason: Exclude<Reason, "trained"> | null } {
  const since = Object.entries(marks).filter(([k]) => k > lastWorkout && k <= today).sort(([a], [b]) => (a < b ? -1 : 1));
  // Un entreno sin apuntar también es un entreno.
  const trained = since.filter(([, r]) => r === "trained").pop()?.[0];
  const count = new Map<Exclude<Reason, "trained">, number>();
  for (const [k, r] of since) if (r !== "trained" && k > (trained ?? "")) count.set(r, (count.get(r) ?? 0) + 1);
  const reason = [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { days: trained ? daysFrom(trained, today) : daysOff, reason };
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

/** Unas vacaciones: el primer día y cuántos dura el viaje. */
export type Trip = { from: string; days: number };

export const MAX_TRIP = 120;
export const shiftDay = (key: string, days: number) => dayKey(addDays(parseKey(key), days));
export const daysFrom = (from: string, to: string) => Math.round((parseKey(to).getTime() - parseKey(from).getTime()) / 86_400_000);

/** Las vacaciones a las que pertenece un día: todos los días seguidos marcados así. */
export function tripAt(marks: Marks, day: string): Trip | null {
  if (marks[day] !== "holiday") return null;
  let from = day;
  let to = day;
  while (marks[shiftDay(from, -1)] === "holiday") from = shiftDay(from, -1);
  while (marks[shiftDay(to, 1)] === "holiday") to = shiftDay(to, 1);
  return { from, days: daysFrom(from, to) + 1 };
}

/** Las vacaciones de ahora o, si no hay, las próximas. */
export function nextTrip(marks: Marks, today: string): Trip | null {
  const day = Object.keys(marks).filter((k) => k >= today && marks[k] === "holiday").sort()[0];
  return day ? tripAt(marks, day) : null;
}

/** Guarda unas vacaciones. Si se están cambiando, primero borra las fechas de antes. */
export function setTrip(marks: Marks, trip: Trip | null, previous: Trip | null = null): Marks {
  const next = { ...marks };
  for (let i = 0; previous && i < previous.days; i++) {
    const k = shiftDay(previous.from, i);
    if (next[k] === "holiday") delete next[k];
  }
  // Un entreno que se apuntó a mano sigue siendo un entreno.
  for (let i = 0; trip && i < Math.min(trip.days, MAX_TRIP); i++) {
    const k = shiftDay(trip.from, i);
    if (next[k] !== "trained") next[k] = "holiday";
  }
  return next;
}

/**
 * Días sin entrenar que cuentan: se quitan los que tienen una explicación.
 * Volver de vacaciones empieza de cero: lo de antes del viaje ya no importa.
 */
export function unexplainedDays(daysOff: number, lastWorkout: string, today: string, marks: Marks) {
  const since = Object.entries(marks).filter(([k]) => k > lastWorkout && k <= today);
  const restart = since.filter(([, r]) => r === "trained" || r === "holiday").map(([k]) => k).sort().pop();
  const base = restart
    ? Math.round((parseKey(today).getTime() - parseKey(restart).getTime()) / 86_400_000)
    : daysOff;
  const excused = since.filter(([k, r]) => r !== "trained" && k > (restart ?? lastWorkout)).length;
  return Math.max(0, base - excused);
}

/**
 * El objetivo de una semana, según los días que quedaban libres para entrenar.
 * Descansar 3 días es parte de entrenar 4: solo baja si ya no caben los entrenos.
 */
export function weekTarget(usual: number, excused: number) {
  return Math.min(usual, 7 - excused);
}
