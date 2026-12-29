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
  /** Las fases de antes, para no cambiar el objetivo de aquellas semanas. */
  earlier?: Earlier[];
};
type Earlier = { from: string; until: string; days: number };
const EARLIER_MAX = 40;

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
      isDay(p.from) && (p.until === null || isDay(p.until)) && p.before?.usual > 0 && p.before?.limit > 0 &&
      (p.earlier === undefined || (Array.isArray(p.earlier) && p.earlier.length <= EARLIER_MAX && p.earlier.every((e: Earlier | null) => isDay(e?.from) && isDay(e?.until) && Number.isInteger(e?.days) && e!.days >= 0 && e!.days <= 7)));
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

/**
 * El objetivo de una semana concreta, también de las pasadas. `learned` es el que tenía esa semana
 * según sus entrenos. Lo elegido vale desde el lunes siguiente (o desde hoy, si es lunes): así,
 * cambiar de idea nunca cambia lo que ya se ha ganado o perdido.
 */
export function targetForWeek(phase: Phase | null, monday: string, learned: number) {
  if (!phase) return learned;
  // Primero lo de antes: ahí se guarda también el objetivo de una semana ya empezada.
  const old = phase.earlier?.find((e) => monday >= e.from && monday < e.until);
  if (old) return old.days;
  if (monday >= phase.from && (phase.until === null || monday < phase.until)) return phase.days;
  return remembers(phase, monday) ? phase.before.usual : learned;
}

/** Lo que se eligió hasta hoy, para que las semanas de entonces sigan contando igual. */
function past(phase: Phase | null, today: string): Earlier[] {
  if (!phase) return [];
  const until = phase.until !== null && phase.until < today ? phase.until : today;
  const last = phase.from < until ? [{ from: phase.from, until, days: phase.days }] : [];
  // Después de una época floja, las semanas siguientes contaron como antes de ella.
  const memory = phase.until !== null && remembers(phase, phase.until) ? dayKey(addDays(parseKey(phase.until), MEMORY_DAYS)) : null;
  const after = memory && phase.until! < today ? [{ from: phase.until!, until: memory < today ? memory : today, days: phase.before.usual }] : [];
  return [...(phase.earlier ?? []), ...last, ...after].slice(-EARLIER_MAX);
}

/** Lo que se acaba de elegir. Cambiar solo la fecha de vuelta no empieza una fase nueva. */
export function startPhase(phase: Phase | null, today: string, next: Pick<Phase, "kind" | "days" | "until" | "before">): Phase {
  const same = isActive(phase, today) && phase.kind === next.kind && (phase.days === next.days || phase.from === today);
  const earlier = same ? phase.earlier : past(phase, today);
  return { ...next, from: same ? phase.from : today, ...(earlier?.length && { earlier }) };
}

/** Elegir un lunes vale para esa semana, salvo que ya se haya entrenado: entonces sigue con el objetivo que tenía. */
export function keepWeek(next: Phase | null, last: Phase | null, monday: string, learned: number, before: Phase["before"]): Phase | null {
  const target = targetForWeek(last, monday, learned);
  if (targetForWeek(next, monday, learned) === target) return next;
  const week = { from: monday, until: dayKey(addDays(parseKey(monday), 1)), days: target };
  const phase: Phase = next ?? { kind: "build", days: target, from: monday, until: monday, before };
  return { ...phase, earlier: [week, ...(phase.earlier ?? []).slice(1 - EARLIER_MAX)] };
}

/** Termina la fase hoy, recordando cómo entrenaba antes. */
export function endPhase(phase: Phase, today: string): Phase | null {
  if (phase.from < today) return { ...phase, until: today };
  // Elegida y quitada el mismo día: como si nada, salvo que hubiera otras antes.
  return phase.earlier?.length ? { ...phase, kind: "build", until: today } : null;
}
