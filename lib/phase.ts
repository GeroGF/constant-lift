import { addDays, dayKey } from "./calendar";

export type PhaseKind = "build" | "busy";

/** Lo que la persona ha decidido, que manda sobre lo que se deduce de su historial. */
export type Phase = {
  kind: PhaseKind;
  /** Entrenos por semana que quiere hacer. */
  days: number;
  from: string;
  /** Primer día fuera de la fase. */
  until: string | null;
  /** Cómo entrenaba antes, para volver a eso cuando termine. */
  before: { usual: number; limit: number };
};

const MEMORY_DAYS = 56;
const parseKey = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** Días de descanso que ya son demasiados para alguien que quiere ir `days` veces. */
export function limitFor(days: number) {
  if (days <= 0) return Infinity;
  return [11, 6, 5, 5, 4, 4, 4][Math.min(days, 7) - 1];
}

/** Los días por semana que alguien nuevo dice que quiere entrenar. */
export const STARTS = [1, 2, 3, 4, 5, 6];
export const parseStart = (raw: unknown): number | null => STARTS.find((d) => String(d) === String(raw)) ?? null;

export function parsePhase(raw: string | null): Phase | null {
  try {
    const p = JSON.parse(raw ?? "null");
    const isDay = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
    const ok =
      p && ["build", "busy"].includes(p.kind) && Number.isInteger(p.days) && p.days >= 0 && p.days <= 7 &&
      isDay(p.from) && (p.until === null || isDay(p.until)) && p.before?.usual > 0 && p.before?.limit > 0;
    return ok ? (p as Phase) : null;
  } catch {
    return null;
  }
}

export const isActive = (phase: Phase | null, today: string): phase is Phase =>
  phase !== null && phase.from <= today && (phase.until === null || today < phase.until);

/** Una época floja no debe convertirse en tu nueva normalidad: se recuerda la de antes. */
function remembers(phase: Phase, day: string) {
  return phase.kind === "busy" && phase.until !== null && day >= phase.until && day < dayKey(addDays(parseKey(phase.until), MEMORY_DAYS));
}

/**
 * Días sin entrenar que cuentan. Avisar de que estás ocupado pone el contador a cero,
 * y terminar esa época también: el primer día de vuelta nadie llega tarde.
 */
export function countedDays(phase: Phase | null, today: string, days: number) {
  if (!phase || phase.kind !== "busy") return days;
  const running: boolean = isActive(phase, today);
  const start = running ? phase.from : phase.until;
  if (!start || start > today) return days;
  return Math.min(days, Math.round((parseKey(today).getTime() - parseKey(start).getTime()) / 86_400_000));
}

/** El objetivo semanal y el límite de descanso que valen hoy. */
export function plan(phase: Phase | null, today: string, learned: { usual: number; limit: number }) {
  const resting = phase && remembers(phase, today) ? phase.before : learned;
  if (isActive(phase, today)) {
    const goal = limitFor(phase.days);
    return {
      usual: phase.days,
      limit: phase.kind === "build" ? (phase.days > phase.before.usual ? Math.min(phase.before.limit, goal) : phase.before.limit) : Math.max(phase.before.limit, goal),
    };
  }
  return resting;
}

/** El objetivo de una semana concreta, también de las pasadas. */
export function targetForWeek(phase: Phase | null, monday: string, sunday: string, learned: number) {
  if (!phase) return learned;
  if (sunday < phase.from) return phase.before.usual;
  // Subir empieza el lunes siguiente; bajar, desde ya.
  if (phase.kind === "build" && monday < phase.from) return phase.before.usual;
  if (phase.until === null || monday < phase.until) return phase.days;
  return remembers(phase, monday) ? phase.before.usual : learned;
}

/** Termina la fase hoy, recordando cómo entrenaba antes. */
export function endPhase(phase: Phase, today: string): Phase | null {
  return phase.from >= today ? null : { ...phase, until: today };
}
