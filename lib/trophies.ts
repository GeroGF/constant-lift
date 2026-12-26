// Los trofeos salen del historial, con el día real en que se ganaron. Ninguno es por
// levantar más: son por aparecer, una y otra vez, y por cuidarse.
import type { Week } from "./band";
import { dayKey } from "./calendar";
import { shiftDay, type Marks } from "./marks";
import type { Part } from "./muscles";
import type { Note } from "./note";

export const TROPHIES = [
  "gold", "unbroken", "diamond", "silver", "year", "many", "hundred", "newyear", "record", "back", "fifty", "flame", "month", "explorer",
  "push", "pull", "first", "ten", "legs", "note", "rest", "week", "whole", "weekend", "early", "night", "short", "long",
] as const;
export type Trophy = (typeof TROPHIES)[number];
/** Los que se han ganado, o vuelto a ganar, desde la última felicitación. */
export const toCelebrate = (now: Earned, seen: Earned) => TROPHIES.filter((id) => (now[id]?.times ?? 0) > (seen[id]?.times ?? 0));
/** El primer día que se ganó (vacío si es anterior a lo que se conoce), el último y cuántas veces. */
export type Win = { first: string; last: string; times: number };
export type Earned = Partial<Record<Trophy, Win>>;

type Facts = {
  /** Del más antiguo al más nuevo. */
  workouts: { start: string; end?: string; parts?: Part[]; exercises?: string[] }[];
  /** Hevy no ha dado todo el historial: los primeros entrenos son anteriores. */
  capped: boolean;
  history: Week[];
  marks: Marks;
  /** Todas las cartas escritas, leídas o no. */
  letters: Note[];
  today: string;
};

const MINUTE = 60_000;

/** Los días en que se completan `n` semanas seguidas que cumplen algo. Las justificadas no cortan. */
function runs(history: Week[], n: number, ok: (w: Week) => boolean) {
  let count = 0;
  const days: string[] = [];
  for (const w of history) {
    if (ok(w)) {
      if (++count % n === 0) days.push(w.last!);
    } else if (!w.excused && !w.current) count = 0;
  }
  return days;
}

export function findTrophies({ workouts, capped, history, marks, letters, today }: Facts): Earned {
  const days = workouts.map((w) => dayKey(new Date(w.start)));
  const trained = [...new Set(days)];
  const on = (part: Part) => days.filter((_, i) => workouts[i].parts?.includes(part));
  const kinds = { push: on("push"), pull: on("pull"), legs: on("legs") };
  const hadIn = (kind: Part, w: Week) => kinds[kind].find((d) => d >= w.monday && d <= shiftDay(w.monday, 6));
  const nth = (n: number) => days.slice(n - 1, n);
  const each = (list: string[], n: number) => list.filter((_, i) => (i + 1) % n === 0);
  const hour = (i: number) => new Date(workouts[i].start).getHours();
  const minutes = (i: number) => (workouts[i].end ? (Date.parse(workouts[i].end!) - Date.parse(workouts[i].start)) / MINUTE : NaN);
  const years = Array.from({ length: 20 }, (_, i) => trained.length > 0 && trained.find((d) => d >= shiftDay(trained[0], 365 * (i + 1)))).filter((d): d is string => !!d);

  // El día en que se han probado treinta ejercicios distintos.
  const tried = new Set<string>();
  const explorer: string[] = [];
  workouts.forEach((w, i) => {
    for (const e of w.exercises ?? []) if (tried.add(e).size === 30 && explorer.length === 0) explorer.push(days[i]);
  });

  // El día en que un mes pasa a ser el de más entrenos. Los dos primeros solo sirven para comparar.
  const months = new Map<string, string[]>();
  for (const d of trained) months.set(d.slice(0, 7), [...(months.get(d.slice(0, 7)) ?? []), d]);
  const record: string[] = [];
  let most = 0;
  [...months.values()].forEach((list, i) => {
    if (i >= 2 && list.length > most) record.push(list[most]);
    most = Math.max(most, list.length);
  });

  const found: Record<Trophy, string[]> = {
    gold: history.filter((w, i) => w.gold && !history[i - 1]?.gold).map((w) => w.last ?? w.monday),
    silver: runs(history, 12, (w) => w.met),
    month: runs(history, 4, (w) => w.met),
    week: history.filter((w) => w.met && w.last).map((w) => w.last!),
    flame: runs(history, 10, (w) => w.last !== null),
    diamond: runs(history, 26, (w) => w.last !== null),
    unbroken: runs(history, 52, (w) => w.last !== null),
    first: nth(1),
    ten: nth(10),
    fifty: nth(50),
    hundred: each(days, 100),
    many: nth(250),
    year: years,
    record,
    newyear: trained.filter((d, i) => /-01-0[1-7]$/.test(d) && trained[i - 1]?.slice(0, 7) !== d.slice(0, 7)),
    // Siete días enteros sin entrenar, y de vuelta.
    back: trained.filter((d, i) => i > 0 && trained[i - 1] < shiftDay(d, -7)),
    weekend: trained.filter((d, i) => new Date(`${d}T12:00`).getDay() === 0 && trained[i - 1] === shiftDay(d, -1)),
    early: days.filter((_, i) => hour(i) >= 4 && hour(i) < 7),
    night: days.filter((_, i) => hour(i) >= 22 || hour(i) < 4),
    short: days.filter((_, i) => minutes(i) >= 5 && minutes(i) <= 30),
    long: days.filter((_, i) => minutes(i) >= 90 && minutes(i) <= 300),
    push: each(kinds.push, 25),
    pull: each(kinds.pull, 25),
    legs: runs(history, 4, (w) => !!hadIn("legs", w)),
    whole: history.flatMap((w) => {
      const all = [hadIn("push", w), hadIn("pull", w), hadIn("legs", w)];
      return all.every((d) => d !== undefined) ? [all.sort().at(-1)!] : [];
    }),
    explorer,
    // El primer día de cada viaje que ya ha empezado.
    rest: Object.keys(marks).filter((d) => marks[d] === "holiday" && marks[shiftDay(d, -1)] !== "holiday" && d <= today).sort(),
    note: letters.map((n) => n.date).sort(),
  };
  const unsure = new Set<Trophy>(capped ? ["first", "ten", "fifty", "hundred", "many", "year", "explorer", "push", "pull"] : []);
  return Object.fromEntries(
    TROPHIES.filter((id) => found[id].length > 0).map((id) => [id, { first: unsure.has(id) ? "" : found[id][0], last: found[id].at(-1)!, times: found[id].length }]),
  );
}

/** Junta lo de ahora con lo que ya se tenía: ni la fecha del primero ni las veces se pierden. */
export function keep(now: Earned, had: Earned | null): Earned {
  const all: Earned = { ...now };
  for (const id of TROPHIES) {
    const old = had?.[id];
    if (old) all[id] = { first: old.first, last: now[id] && now[id].last > old.last ? now[id].last : old.last, times: Math.max(old.times, now[id]?.times ?? 0) };
  }
  return all;
}

export function parseEarned(raw: string | null): Earned | null {
  try {
    const data = JSON.parse(raw ?? "null");
    if (!data || typeof data !== "object") return null;
    const isDay = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
    return Object.fromEntries(
      TROPHIES.filter((id) => data[id] && isDay(data[id].last) && (data[id].first === "" || isDay(data[id].first)) && Number.isInteger(data[id].times) && data[id].times > 0)
        .map((id) => [id, { first: data[id].first, last: data[id].last, times: data[id].times }]),
    );
  } catch {
    return null;
  }
}
