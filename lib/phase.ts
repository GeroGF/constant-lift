import { addDays, dayKey } from "./calendar";
import type { Unit } from "./comeback";
import type { HevyWorkout } from "./hevy";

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
      limit: phase.kind === "build" ? Math.min(phase.before.limit, goal) : Math.max(phase.before.limit, goal),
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

export type StepUp = { title: string; now: string; next: string };

/**
 * Ejercicios listos para subir: mismo peso máximo en las dos últimas sesiones
 * sin perder repeticiones ni series. Es una regla sencilla y visible, no una predicción.
 */
export function readyToGoUp(workouts: HevyWorkout[], assisted: string[], unit: Unit, now = Date.now(), max = 6): StepUp[] {
  const recent = workouts.filter((w) => now - Date.parse(w.start_time) < 35 * 86_400_000);
  const sessions = new Map<string, { title: string; top: number; reps: number; sets: number }[]>();
  for (const w of recent) {
    // Un ejercicio puede salir dos veces en la misma sesión: cuenta como uno.
    const merged = new Map<string, HevyWorkout["exercises"][number]>();
    for (const e of w.exercises) {
      const seen = merged.get(e.exercise_template_id);
      merged.set(e.exercise_template_id, seen ? { ...seen, sets: [...seen.sets, ...e.sets] } : e);
    }
    for (const e of merged.values()) {
      const working = e.sets.filter((s) => s.type !== "warmup" && s.weight_kg && s.reps);
      if (working.length === 0 || assisted.includes(e.exercise_template_id)) continue;
      const top = Math.max(...working.map((s) => s.weight_kg!));
      const atTop = working.filter((s) => s.weight_kg === top);
      const list = sessions.get(e.exercise_template_id) ?? [];
      list.push({ title: e.title, top, reps: atTop.reduce((n, s) => n + s.reps!, 0), sets: atTop.length });
      sessions.set(e.exercise_template_id, list);
    }
  }
  return [...sessions.values()]
    .filter(([last, prev]) => prev && last.top === prev.top && last.reps >= prev.reps && last.sets >= prev.sets && last.reps / last.sets >= 5)
    .slice(0, max)
    .map(([last]) => {
      const value = unit === "lb" ? Math.round(last.top / 0.45359237) : last.top;
      const step = unit === "lb" ? (value >= 40 ? 5 : 2) : value >= 20 ? 2.5 : 1;
      return { title: last.title, now: `${value} ${unit}`, next: `${Number((value + step).toFixed(2))} ${unit}` };
    });
}
