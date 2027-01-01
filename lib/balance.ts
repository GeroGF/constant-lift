// Cuántas series hace de cada músculo a la semana y cuánto lleva sin entrenarlo.
import type { HevyWorkout } from "./hevy";
import { MUSCLES, type Worked } from "./muscles";
import { daysSince, getRhythm } from "./rhythm";

/**
 * Series semanales por músculo por debajo de las que se queda corto. Es el mínimo que recomiendan
 * Iversen y otros (2021), «No Time to Lift?», Sports Medicine: https://pubmed.ncbi.nlm.nih.gov/34125411/
 */
export const MINIMUM = 4;
const MONTH = 28;
/** Por seguido que entrene un músculo, unos pocos días sin él no son un olvido. */
const PATIENCE = 10;

/** `none`, nada en un mes; `late`, más de lo que suele dejar pasar; `low`, pocas series. */
export type Level = "none" | "late" | "low" | "ok";
export type Balance = { muscle: string; weekly: number; /** Desde la última vez, o nada si nunca. */ days: number | null; level: Level };

/** La media de las últimas cuatro semanas. Una serie cuenta media para los músculos que solo ayudan. */
export function balanceOf(workouts: HevyWorkout[], worked: Record<string, Worked>, now: number): Balance[] {
  // Quien lleva dos semanas no tiene cuatro: se reparte entre las que hay.
  const weeks = workouts.length ? Math.min(MONTH, Math.max(7, daysSince(workouts.at(-1)!.start_time, now) + 1)) / 7 : 1;
  return MUSCLES.map((muscle) => {
    let total = 0;
    const dates: string[] = [];
    for (const w of workouts) {
      let sets = 0;
      for (const e of w.exercises) {
        const on = worked[e.exercise_template_id];
        const share = on?.main === muscle ? 1 : on?.also.includes(muscle) ? 0.5 : 0;
        if (share) sets += e.sets.filter((s) => s.type !== "warmup").length * share;
      }
      if (sets === 0) continue;
      dates.push(w.start_time);
      if (now - Date.parse(w.start_time) < MONTH * 86_400_000) total += sets;
    }
    const days = dates.length ? daysSince(dates[0], now) : null;
    const weekly = total / weeks;
    const limit = getRhythm(dates, PATIENCE)?.limit ?? Infinity;
    return { muscle, weekly, days, level: total < 1 ? "none" : days! >= limit ? "late" : Math.round(weekly) < MINIMUM ? "low" : "ok" };
  });
}
