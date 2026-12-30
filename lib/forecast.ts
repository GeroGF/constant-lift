// Los próximos entrenos, para pintarlos muy suave en el calendario: los días en que suele ir
// y lo que toca cada uno. Es una pista, no un plan: si un día no va, se vuelve a calcular.
import { addDays, dayKey } from "./calendar";
import type { HevyWorkout } from "./hevy";
import type { Kind } from "./muscles";
import { whoseTurn, type Group } from "./next";

const DAY = 86_400_000;
const WEEKS = 8;
export const AHEAD = 7;
/** Un día de la semana es suyo si va al menos esta parte de las veces. */
const OFTEN = 0.6;

type Options = {
  now: number;
  /** Días por semana que se propone. */
  goal: number;
  /** El descanso más habitual, por si no tiene días fijos. */
  gap: number | null;
  /** Días ya explicados: vacaciones, descanso… */
  busy: (key: string) => boolean;
  /** Con poco tiempo, cuántos caben como mucho en la semana de ese lunes. */
  most?: (monday: string) => number;
};

/** `workouts` va del más nuevo al más antiguo. */
export function forecast(workouts: HevyWorkout[], kinds: Record<string, Kind>, { now, goal, gap, busy, most }: Options): Map<string, Group> {
  const found = new Map<string, Group>();
  if (workouts.length === 0 || goal <= 0) return found;
  const trained = new Set(workouts.map((w) => dayKey(new Date(w.start_time))));
  const today = new Date(now);
  const last = new Date(workouts[0].start_time);
  const days = Array.from({ length: AHEAD + 1 }, (_, i) => addDays(today, i)).filter((d) => !trained.has(dayKey(d)) && !busy(dayKey(d)));

  // En qué días de la semana va, según sus últimas ocho semanas entrenando.
  const count = Array<number>(7).fill(0);
  let weeks = 0;
  for (let i = 0; i < WEEKS; i++) {
    const week = Array.from({ length: 7 }, (_, d) => addDays(last, -7 * i - d)).filter((d) => trained.has(dayKey(d)));
    if (week.length > 0) weeks++;
    for (const d of week) count[d.getDay()]++;
  }
  const usual = count.map((n) => weeks >= 3 && n / weeks >= OFTEN);
  const fixed = usual.filter(Boolean).length >= goal * 0.75;
  // Sin días fijos solo se sabe cuándo suele tocar el siguiente.
  const due = dayKey(addDays(last, Math.max(1, Math.round(gap ?? 7 / goal))));
  const picked = fixed ? days.filter((d) => usual[d.getDay()]) : days.filter((d) => dayKey(d) >= due).slice(0, 1);

  let list = workouts;
  let all = kinds;
  const perWeek = new Map<string, number>();
  for (const day of picked) {
    const key = dayKey(day);
    if (most) {
      const start = addDays(day, -((day.getDay() + 6) % 7));
      const monday = dayKey(start);
      const done = perWeek.get(monday) ?? Array.from({ length: 7 }, (_, i) => dayKey(addDays(start, i))).filter((k) => trained.has(k)).length;
      if (done >= most(monday)) continue;
      perWeek.set(monday, done + 1);
    }
    // El primero es el mismo que propone Entreno; los demás, como si se hubiera hecho el anterior.
    const time = found.size === 0 ? now : new Date(day.getFullYear(), day.getMonth(), day.getDate(), last.getHours(), last.getMinutes()).getTime() + DAY / 24;
    const group = whoseTurn(list, all, time)?.groups[0].group;
    if (!group) break;
    found.set(key, group);
    const start_time = new Date(day.getFullYear(), day.getMonth(), day.getDate(), last.getHours(), last.getMinutes()).toISOString();
    list = [{ id: `next-${key}`, title: "", start_time, end_time: start_time, exercises: [] } as unknown as HevyWorkout, ...list];
    all = { ...all, [`next-${key}`]: group };
  }
  return found;
}
