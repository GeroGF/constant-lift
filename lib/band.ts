// La racha y la cinta del gato. La racha cuenta como la de Hevy: semanas seguidas con
// al menos un entreno. La cinta es su color, como los cinturones de kárate.
import { addDays, dayKey } from "./calendar";
import type { Marks } from "./marks";
import type { Phase } from "./phase";

export const BANDS = ["white", "yellow", "orange", "green", "blue", "brown", "black", "gold"] as const;
export type Band = (typeof BANDS)[number];
/** Semanas seguidas que pide cada cinta. */
export const WEEKS: Record<Band, number> = { white: 0, yellow: 2, orange: 4, green: 8, blue: 12, brown: 20, black: 32, gold: 48 };

export const bandFor = (weeks: number): Band => BANDS.findLast((b) => weeks >= WEEKS[b])!;
export const nextBand = (band: Band): Band | null => BANDS[BANDS.indexOf(band) + 1] ?? null;

/** Lo que lleva el gato. Quien pierde la racha y vuelve no empieza de blanco: lleva el amanecer. */
export type Look = Band | "sunrise";
export const lookFor = (weeks: number, best: number): Look => (weeks === 1 && best >= WEEKS.yellow ? "sunrise" : bandFor(weeks));

export type Streak = {
  weeks: number;
  /** La racha más larga que se ha tenido. */
  best: number;
  /** Los siete días de esta semana, de lunes a domingo: si se entrenó. */
  thisWeek: boolean[];
  /** Esta semana no puede romper la racha: vacaciones, enfermedad o lesión. */
  frozen: boolean;
  /** La racha llega hasta el entreno más antiguo que se conoce: puede ser más larga. */
  open: boolean;
};

const mondayOf = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));

export function getStreak(dates: string[], marks: Marks, phase: Phase | null, injured: boolean, now: number): Streak {
  const today = dayKey(new Date(now));
  const trained = new Set(dates.map((d) => dayKey(new Date(d))));
  for (const [day, reason] of Object.entries(marks)) if (reason === "trained" && day <= today) trained.add(day);
  const days = [...trained].sort();
  const last = days.at(-1) ?? today;
  const current = mondayOf(new Date(now));

  const weekOf = (monday: Date) => Array.from({ length: 7 }, (_, i) => dayKey(addDays(monday, i)));
  // Una semana sin entrenos no rompe la racha si hay un motivo. Tampoco suma.
  const excused = (week: string[]) =>
    week.some((d) => marks[d] === "holiday" || marks[d] === "sick") ||
    (injured && week[6] > last) ||
    (phase !== null && phase.kind === "busy" && phase.days === 0 && phase.from <= week[6] && (phase.until === null || week[0] < phase.until));

  let run = 0;
  let best = 0;
  let broken = false;
  if (days.length > 0) {
    const [y, m, d] = days[0].split("-").map(Number);
    for (let monday = mondayOf(new Date(y, m - 1, d)); monday <= current; monday = addDays(monday, 7)) {
      const week = weekOf(monday);
      if (week.some((k) => trained.has(k))) best = Math.max(best, ++run);
      // A la semana de ahora todavía le quedan días.
      else if (monday < current && !excused(week)) {
        run = 0;
        broken = true;
      }
    }
  }
  const week = weekOf(current);
  const thisWeek = week.map((k) => trained.has(k));
  return { weeks: run, best, thisWeek, frozen: !thisWeek.includes(true) && excused(week), open: !broken };
}

/** Lo que se recuerda en el navegador: el récord y la cinta de la última visita. */
export type Seen = { best: number; band: Band };

export function parseSeen(raw: string | null): Seen | null {
  try {
    const s = JSON.parse(raw ?? "null");
    return s && Number.isInteger(s.best) && s.best >= 0 && BANDS.includes(s.band) ? { best: s.best, band: s.band } : null;
  } catch {
    return null;
  }
}
