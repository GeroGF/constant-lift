import { getProgress, goalByWeek } from "../band";
import type { Note } from "../note";
import { emptyRun, setMarks, unexplainedDays, type Marks } from "../marks";
import { countedDays, limitFor, plan, type Phase } from "../phase";
import { breakLevel, daysSince, getRhythm, goalFrom, weeklyPace } from "../rhythm";

/** El día en la zona horaria de la persona: el servidor está en otra. */
export function dayIn(tz: string, time: number) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(time);
}

export function isTimeZone(tz: unknown): tz is string {
  if (typeof tz !== "string" || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export type State = { marks: Marks; phase: Phase | null; injured: boolean; note?: Note | null; start?: number | null; tz: string };
export type Sent = { sentFor: string | null; sentLevel: number };

/**
 * Cuánto se ha alargado el parón, con las mismas reglas que la página.
 * El nivel llega como mucho a 2: un correo al pasar el límite, otro al doblarlo y ya.
 */
export function breakNow(dates: string[], state: State, now: number) {
  const last = [...dates].sort((a, b) => Date.parse(b) - Date.parse(a))[0];
  const rhythm = getRhythm(dates);
  const pace = weeklyPace(dates);
  const today = dayIn(state.tz, now);
  const quiet = state.injured || state.marks[today] === "holiday" || state.marks[today] === "sick";
  // Quien empieza aún no tiene ritmo: cuenta con los días que dijo que quería entrenar.
  const learned = rhythm && pace !== null ? { usual: goalFrom(pace), limit: rhythm.limit } : state.start ? { usual: state.start, limit: limitFor(state.start) } : null;
  if (!last || !learned) return null;
  const goal = plan(state.phase, today, learned);
  const days = countedDays(state.phase, today, unexplainedDays(daysSince(last, now), dayIn(state.tz, Date.parse(last)), today, state.marks));
  return { last, days, level: quiet ? 0 : Math.min(2, breakLevel(days, goal.limit)) };
}

/** Lo que lleva esta semana y su objetivo, con las mismas cuentas que la página pero en su zona horaria. */
export function weekSoFar(dates: string[], state: State, now: number) {
  const noon = (time: number) => new Date(`${dayIn(state.tz, time)}T12:00`);
  const days = dates.map((d) => noon(Date.parse(d)).toISOString());
  const today = noon(now).getTime();
  const { done, target } = getProgress(days, goalByWeek(days, today, state.start), state.marks, state.phase, state.injured, today);
  return target > 0 ? { done, target } : null;
}

/** Si toca escribir y qué hay que recordar para no repetirse. */
export function nextStep(found: { last: string; level: number }, sent: Sent): { send: boolean } & Sent {
  const before = sent.sentFor === found.last ? sent.sentLevel : 0;
  // Si el parón quedó explicado, la cuenta vuelve a empezar.
  if (found.level === 0) return { send: false, sentFor: found.last, sentLevel: 0 };
  return { send: found.level > before, sentFor: found.last, sentLevel: Math.max(before, found.level) };
}

/** "Estaba planeado", desde el correo: los días sin entrenar pasan a ser descanso. */
export function markPlanned(marks: Marks, last: string, tz: string, now: number) {
  const lastDay = dayIn(tz, Date.parse(last));
  const today = dayIn(tz, now);
  if (today <= lastDay) return marks;
  return setMarks(marks, emptyRun(today, new Set([lastDay]), lastDay, today).filter((k) => !marks[k]), "rest");
}
