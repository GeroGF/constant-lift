// La racha y la cinta del gato. La racha cuenta como la de Hevy: semanas seguidas con al
// menos un entreno. La cinta, como los cinturones de kárate, sube al cumplir el objetivo propio.
import { addDays, dayKey } from "./calendar";
import { weekTarget, type Marks } from "./marks";
import { targetForWeek, type Phase } from "./phase";
import { goalFrom, weeklyPace } from "./rhythm";

export const BANDS = ["white", "yellow", "orange", "green", "blue", "brown", "black", "gold"] as const;
export type Band = (typeof BANDS)[number];
/** Semanas cumplidas que pide cada cinta. La dorada son unos cuatro meses. */
export const WEEKS: Record<Band, number> = { white: 0, yellow: 1, orange: 2, green: 4, blue: 6, brown: 9, black: 12, gold: 16 };

export const bandFor = (weeks: number): Band => BANDS.findLast((b) => weeks >= WEEKS[b])!;
export const nextBand = (band: Band): Band | null => BANDS[BANDS.indexOf(band) + 1] ?? null;
const below = (band: Band): Band => BANDS[Math.max(0, BANDS.indexOf(band) - 1)];

const parse = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const mondayOf = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));
const weekOf = (monday: Date) => Array.from({ length: 7 }, (_, i) => dayKey(addDays(monday, i)));

/** Todos los lunes desde el primer día entrenado hasta hoy. */
function mondays(first: string, now: number) {
  const list: Date[] = [];
  for (let m = mondayOf(parse(first)); m.getTime() <= now; m = addDays(m, 7)) list.push(m);
  return list;
}

/** Entrenos de cada día, contando los que no se apuntaron en Hevy. */
function perDay(dates: string[], marks: Marks, today: string) {
  const days = new Map<string, number>();
  for (const d of dates) {
    const key = dayKey(new Date(d));
    days.set(key, (days.get(key) ?? 0) + 1);
  }
  for (const [day, reason] of Object.entries(marks)) if (reason === "trained" && day <= today && !days.has(day)) days.set(day, 1);
  return days;
}

/** Una semana sin entrenos con un motivo: vacaciones, enfermedad, lesión o exámenes. */
function excused(week: string[], marks: Marks, phase: Phase | null, injured: boolean, last: string) {
  return (
    week.some((d) => marks[d] === "holiday" || marks[d] === "sick") ||
    (injured && week[6] > last) ||
    (phase !== null && phase.kind === "busy" && phase.days === 0 && phase.from <= week[6] && (phase.until === null || week[0] < phase.until))
  );
}

export type Streak = {
  weeks: number;
  /** La racha más larga que se ha tenido. */
  best: number;
  /** Los siete días de esta semana, de lunes a domingo: si se entrenó. */
  thisWeek: boolean[];
  /** Esta semana no puede romper la racha. */
  frozen: boolean;
  /** Nunca se ha roto desde el entreno más antiguo que se conoce: puede ser más larga. */
  open: boolean;
};

export function getStreak(dates: string[], marks: Marks, phase: Phase | null, injured: boolean, now: number): Streak {
  const today = dayKey(new Date(now));
  const trained = perDay(dates, marks, today);
  const days = [...trained.keys()].sort();
  const last = days.at(-1) ?? today;
  const current = dayKey(mondayOf(new Date(now)));

  let run = 0;
  let best = 0;
  let broken = false;
  for (const monday of days.length ? mondays(days[0], now) : []) {
    const week = weekOf(monday);
    if (week.some((d) => trained.has(d))) best = Math.max(best, ++run);
    // A la semana de ahora todavía le quedan días.
    else if (week[0] < current && !excused(week, marks, phase, injured, last)) {
      run = 0;
      broken = true;
    }
  }
  const week = weekOf(parse(current));
  const thisWeek = week.map((d) => trained.has(d));
  return { weeks: run, best, thisWeek, frozen: !thisWeek.includes(true) && excused(week, marks, phase, injured, last), open: !broken };
}

/**
 * El objetivo que tenía la persona al empezar cada semana. Así, subir de 3 a 5 días no
 * convierte en fallos las semanas de 3. Las primeras, sin ritmo aún, usan el primero que hay.
 */
export function goalByWeek(dates: string[], now: number): Map<string, number> {
  const overall = weeklyPace(dates);
  if (overall === null) return new Map();
  const times = dates.map((d) => Date.parse(d));
  const first = dayKey(new Date(Math.min(...times)));
  const known = mondays(first, now).map((monday) => {
    const pace = weeklyPace(dates.filter((_, i) => times[i] < monday.getTime()));
    return [dayKey(monday), pace === null ? null : goalFrom(pace)] as const;
  });
  const start = known.find(([, goal]) => goal !== null)?.[1] ?? goalFrom(overall);
  return new Map(known.map(([key, goal]) => [key, goal ?? start]));
}

/** Lo que pasó en cada semana, de la más antigua a esta. */
export type Week = {
  monday: string;
  /** El último día entrenado, o nada si no se fue. */
  last: string | null;
  met: boolean;
  excused: boolean;
  current: boolean;
  gold: boolean;
};

export type Progress = {
  band: Band;
  /** Semanas cumplidas que cuentan para la cinta de ahora. */
  weeks: number;
  /** Entrenos de esta semana y los que pide el objetivo. */
  done: number;
  target: number;
  history: Week[];
};

/**
 * Cumplir el objetivo suma una semana; entrenar menos ni suma ni resta; una semana entera
 * sin ir, y sin motivo, baja un color.
 */
export function getProgress(dates: string[], goals: Map<string, number>, marks: Marks, phase: Phase | null, injured: boolean, now: number): Progress {
  const today = dayKey(new Date(now));
  const trained = perDay(dates, marks, today);
  const last = [...trained.keys()].sort().at(-1) ?? today;
  const current = dayKey(mondayOf(new Date(now)));
  let weeks = 0;
  let done = 0;
  let target = 0;
  const history: Week[] = [];
  for (const [monday, goal] of goals) {
    const week = weekOf(parse(monday));
    done = week.reduce((n, d) => n + (trained.get(d) ?? 0), 0);
    const free = week.filter((d) => marks[d] && !trained.has(d)).length;
    target = weekTarget(targetForWeek(phase, monday, week[6], goal), free);
    const met = done > 0 && done >= target;
    const reason = done === 0 && excused(week, marks, phase, injured, last);
    if (met) weeks++;
    else if (done === 0 && monday < current && !reason) weeks = WEEKS[below(bandFor(weeks))];
    history.push({ monday, last: week.findLast((d) => trained.has(d)) ?? null, met, excused: reason, current: monday === current, gold: weeks >= WEEKS.gold });
  }
  return { band: bandFor(weeks), weeks, done, target, history };
}

/** Lo que lleva el gato. La semana en que se vuelve tras perder la racha, lleva el amanecer. */
export type Look = Band | "sunrise";
export const lookFor = (band: Band, streak: Streak): Look => (streak.weeks === 1 && !streak.open && streak.best >= 2 ? "sunrise" : band);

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
