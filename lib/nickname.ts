// El mote del mes: el rango sale de las semanas cumplidas, el cuerpo de lo que más se ha
// entrenado y la costumbre de cómo se entrena. Juntos dan 900 motes distintos, y hay otros 12
// secretos: por entrenar en un día señalado o por sacar una mano de póker con los entrenos.
import type { Week } from "./band";
import { dayKey } from "./calendar";
import type { HevyWorkout } from "./hevy";
import type { Kind } from "./muscles";

export const BODIES = ["push", "pull", "legs", "upper", "full"] as const;
export const HABITS = ["early", "nap", "night", "short", "long", "weekend", "monday", "record", "heavy", "punctual", "restless"] as const;
export const SECRETS = ["kings", "valentine", "halloween", "christmas", "newYear", "royal", "straightFlush", "poker", "fullHouse", "flush", "straight", "trio"] as const;
/** Cada cuerpo tiene tres nombres, que se turnan para que no se repita el de un mes con el siguiente. */
export const NAMES = 3;
export type Body = (typeof BODIES)[number];
export type Habit = (typeof HABITS)[number];
export type Secret = (typeof SECRETS)[number];
export type Nickname = {
  /** El mes del que sale, y si aún no ha terminado. */
  month: string;
  soFar: boolean;
  rank: 0 | 1 | 2 | 3 | 4;
  met: number;
  of: number;
  body: Body;
  /** No es lo que más se entrenó, porque ese mote ya había salido. */
  second: boolean;
  name: number;
  habit: Habit | null;
  /** Si lo hay, manda sobre todo lo demás. */
  secret: Secret | null;
};

/** Una costumbre es algo que pasa al menos la mitad de las veces. */
const OFTEN = 0.5;

/** `volume` son los kilos movidos y `record`, si se levantó más que nunca en algún ejercicio. */
type Session = { start: string; end?: string; kind?: Kind; volume?: number; record?: boolean };
/** Un récord solo cuenta si el ejercicio ya se había hecho unas cuantas veces. */
const KNOWN = 3;

/** Lo que hace falta de cada entreno, del más antiguo al más nuevo. */
export function nicknameSessions(workouts: HevyWorkout[], kinds: Record<string, Kind>): Session[] {
  const best = new Map<string, { kg: number; times: number }>();
  return [...workouts].reverse().map((w) => {
    let volume = 0;
    let record = false;
    for (const e of w.exercises) {
      const sets = e.sets.filter((s) => s.type !== "warmup");
      const kg = Math.max(0, ...sets.map((s) => s.weight_kg ?? 0));
      volume += sets.reduce((n, s) => n + (s.weight_kg ?? 0) * (s.reps ?? 0), 0);
      const known = best.get(e.exercise_template_id) ?? { kg: 0, times: 0 };
      if (known.times >= KNOWN && kg > known.kg) record = true;
      best.set(e.exercise_template_id, { kg: Math.max(kg, known.kg), times: known.times + 1 });
    }
    return { start: w.start_time, end: w.end_time, kind: kinds[w.id], volume, record };
  });
}

const monthOf = (w: { start: string }) => dayKey(new Date(w.start)).slice(0, 7);

/** `workouts` va del más antiguo al más nuevo. */
export function findNickname(workouts: Session[], history: Week[], now: number): Nickname | null {
  return allNicknames(workouts, history, now).at(-1) ?? null;
}

/** Con menos entrenos, un mes no dice gran cosa. */
export const ENOUGH = 4;

/** El mote de cada mes ya terminado, del más antiguo al más nuevo. */
export function pastNicknames(workouts: Session[], history: Week[], now: number): Nickname[] {
  const count = new Map<string, number>();
  for (const w of workouts) count.set(monthOf(w), (count.get(monthOf(w)) ?? 0) + 1);
  return allNicknames(workouts, history, now).filter((n) => !n.soFar && count.get(n.month)! >= ENOUGH);
}

/**
 * Los motes de todos los meses completos, sin repetir ninguno: cada mes se queda con el primero
 * de los que le encajan que no haya salido antes. Quien acaba de empezar usa el mes en marcha.
 */
function allNicknames(workouts: Session[], history: Week[], now: number): Nickname[] {
  const current = dayKey(new Date(now)).slice(0, 7);
  const months = [...new Set(workouts.map(monthOf))];
  const done = months.filter((m) => m < current);
  const used = new Map<string, number>();
  const list: Nickname[] = [];
  for (const month of done.length ? done : months.slice(-1)) {
    const fits = fitting(month, workouts, history, current);
    // Si ya han salido todos, vuelve el que hace más tiempo que no se ve.
    const pick = fits.find((n) => !used.has(wordsOf(n))) ?? fits.reduce((a, b) => (used.get(wordsOf(b))! < used.get(wordsOf(a))! ? b : a));
    used.set(wordsOf(pick), list.length);
    list.push(pick);
  }
  return list;
}

const wordsOf = (n: Nickname) => n.secret ?? [n.rank, n.body, n.name, n.habit].join("-");

/** Todos los motes que le encajan a un mes, del que mejor lo cuenta al que menos. */
function fitting(month: string, workouts: Session[], history: Week[], current: string): Nickname[] {
  const list = workouts.filter((w) => monthOf(w) === month);

  const weeks = history.filter((w) => w.monday.startsWith(month) && !w.excused && (!w.current || w.met));
  const met = weeks.filter((w) => w.met).length;
  const rank = weeks.length === 0 ? 0 : (Math.round((met / weeks.length) * 4) as Nickname["rank"]);

  // De lo más entrenado a lo menos. Con empate gana lo que se ha entrenado más tarde.
  const count = new Map<Body, number>();
  for (const { kind } of [...list].reverse()) if (kind && kind !== "mixed" && kind !== "core") count.set(kind, (count.get(kind) ?? 0) + 1);
  const bodies = [...count].sort((a, b) => b[1] - a[1]).map(([body]) => body);
  if (bodies.length === 0) bodies.push("full");

  const share = (is: (start: Date, minutes: number) => boolean) =>
    list.filter((w) => is(new Date(w.start), w.end ? (Date.parse(w.end) - Date.parse(w.start)) / 60_000 : 60)).length / list.length;
  const habits: Record<Habit, number> = {
    early: share((d) => d.getHours() >= 4 && d.getHours() < 9),
    nap: share((d) => d.getHours() >= 14 && d.getHours() < 17),
    night: share((d) => d.getHours() >= 21 || d.getHours() < 4),
    short: share((_, m) => m >= 5 && m <= 40),
    long: share((_, m) => m >= 90 && m <= 300),
    weekend: share((d) => d.getDay() === 0 || d.getDay() === 6),
    ...sessionHabits(month, list),
  };
  // Las costumbres y los nombres se turnan, para que un mes no se parezca al siguiente.
  const [y, m] = month.split("-").map(Number);
  const turn = y * 12 + m;
  const has = HABITS.filter((h) => habits[h] >= OFTEN);
  const ways: (Habit | null)[] = [...has.map((_, i) => has[(turn + i) % has.length]), null];
  const names = Array.from({ length: NAMES }, (_, i) => (turn + i) % NAMES);

  const base = { month, soFar: month === current, rank, met, of: weeks.length };
  const normal = bodies.flatMap((body, i) => ways.flatMap((habit) => names.map((name): Nickname => ({ ...base, body, second: i > 0, name, habit, secret: null }))));
  return [...secretsOf(list).map((secret) => ({ ...normal[0], secret })), ...normal];
}

/** Las costumbres que no dependen de la hora de cada entreno, sino del mes entero. */
function sessionHabits(month: string, list: Session[]) {
  const enough = list.length >= ENOUGH;
  const days = new Set(list.map((w) => dayKey(new Date(w.start))));
  const [y, m] = month.split("-").map(Number);
  const mondays = Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => new Date(y, m - 1, i + 1)).filter((d) => d.getDay() === 1);
  const times = list.map((w) => new Date(w.start)).map((d) => d.getHours() * 60 + d.getMinutes()).sort((a, b) => a - b);
  const middle = times[Math.floor(times.length / 2)];
  const yes = (v: boolean) => (enough && v ? 1 : 0);
  return {
    monday: yes(mondays.every((d) => days.has(dayKey(d)))),
    record: yes(list.filter((w) => w.record).length >= list.length * OFTEN),
    heavy: yes(list.filter((w) => (w.volume ?? 0) >= 10_000).length >= list.length * OFTEN),
    punctual: yes(times.filter((t) => Math.abs(t - middle) <= 20).length >= list.length * 0.75),
    restless: yes(days.size >= 18),
  };
}

const HOLIDAYS: Record<string, Secret> = { "01-06": "kings", "02-14": "valentine", "10-31": "halloween", "12-25": "christmas", "12-31": "newYear" };

/**
 * Las manos de póker del mes, de la mejor a la peor. Cada entreno es una carta y su palo es lo que se entrenó. Las
 * parejas no cuentan, porque las tiene todo el mundo; cuerpo entero tampoco, porque no es un palo.
 */
function handsOf(list: Session[]): Secret[] {
  const cards = new Map<string, Kind>();
  for (const w of list) if (w.kind && w.kind !== "mixed" && w.kind !== "core" && !cards.has(dayKey(new Date(w.start)))) cards.set(dayKey(new Date(w.start)), w.kind);
  const days = new Set(list.map((w) => dayKey(new Date(w.start))));
  const found = new Set<Secret>();
  for (const day of days) {
    const [y, m, d] = day.split("-").map(Number);
    const run = Array.from({ length: 5 }, (_, i) => dayKey(new Date(y, m - 1, d + i)));
    if (!run.every((k) => days.has(k))) continue;
    const suits = new Set(run.map((k) => cards.get(k)));
    found.add(suits.has(undefined) ? "straight" : suits.size === 5 ? "royal" : suits.size === 1 && !suits.has("full") ? "straightFlush" : "straight");
  }
  const weeks = new Map<string, Map<Kind, number>>();
  for (const [day, kind] of cards) {
    if (kind === "full") continue;
    const [y, m, d] = day.split("-").map(Number);
    const monday = dayKey(new Date(y, m - 1, d - ((new Date(y, m - 1, d).getDay() + 6) % 7)));
    const week = weeks.get(monday) ?? new Map<Kind, number>();
    weeks.set(monday, week.set(kind, (week.get(kind) ?? 0) + 1));
  }
  for (const week of weeks.values()) {
    const [first, second] = [...week.values()].sort((a, b) => b - a);
    if (first >= 4) found.add("poker");
    else if (first === 3) found.add((second ?? 0) >= 2 ? "fullHouse" : "trio");
  }
  const suits = new Set(cards.values());
  if (cards.size >= ENOUGH && suits.size === 1 && !suits.has("full")) found.add("flush");
  return SECRETS.filter((s) => found.has(s));
}

/** Los secretos que ha ganado un mes: las manos legendarias, los días señalados y las demás manos. */
function secretsOf(list: Session[]): Secret[] {
  const hands = handsOf(list);
  const top = hands.filter((h) => SECRET_LEVELS[h] === "legendary");
  // En diciembre caben dos: primero, Nochevieja.
  const holidays = SECRETS.filter((s) => list.some((w) => HOLIDAYS[dayKey(new Date(w.start)).slice(5)] === s)).reverse();
  return [...top, ...holidays, ...hands.filter((h) => !top.includes(h))];
}

/** Lo que se guarda para saber si el mote ya se ha estrenado. */
export const nicknameId = (n: Nickname) => `${n.month}${n.soFar ? "+" : ""}`;

export const RARITIES = ["common", "uncommon", "rare", "epic", "legendary"] as const;
export type Rarity = (typeof RARITIES)[number];

// Lo a menudo que saldría cada pieza. Son estimaciones nuestras: no hay datos de toda la gente.
const RANK_ODDS = [0.12, 0.18, 0.25, 0.25, 0.2];
const BODY_ODDS: Record<Body, number> = { push: 0.28, pull: 0.22, legs: 0.18, upper: 0.2, full: 0.12 };
const HABIT_ODDS: Record<Habit | "none", number> = { none: 0.29, early: 0.1, nap: 0.05, night: 0.08, short: 0.06, long: 0.07, weekend: 0.1, monday: 0.07, record: 0.05, heavy: 0.04, punctual: 0.05, restless: 0.04 };
const SECRET_LEVELS: Record<Secret, Rarity> = {
  kings: "rare", valentine: "rare", halloween: "rare", christmas: "rare", newYear: "rare",
  royal: "legendary", straightFlush: "legendary", poker: "legendary", fullHouse: "epic", flush: "epic", straight: "epic", trio: "rare",
};
/** De lo más raro a lo más normal, qué parte de los motes que salen cae en cada nivel. */
const SHARES: [Rarity, number][] = [["legendary", 0.03], ["epic", 0.13], ["rare", 0.33], ["uncommon", 0.6], ["common", 1]];

type Mix = Pick<Nickname, "rank" | "body" | "habit"> & { secret?: Secret | null };
const keyOf = ({ rank, body, habit }: Mix) => `${rank}-${body}-${habit}`;

// Todas las combinaciones, ordenadas por lo difícil que es que salgan.
const LEVELS = new Map<string, Rarity>();
{
  const all = RANK_ODDS.flatMap((r, rank) => BODIES.flatMap((body) => [null, ...HABITS].map((habit) => ({ key: keyOf({ rank: rank as Mix["rank"], body, habit }), odds: r * BODY_ODDS[body] * HABIT_ODDS[habit ?? "none"] }))));
  let seen = 0;
  for (const { key, odds } of all.sort((a, b) => a.odds - b.odds)) {
    seen += odds;
    LEVELS.set(key, SHARES.find(([, upTo]) => seen <= upTo + 1e-9)?.[0] ?? "common");
  }
}

/** Lo difícil que es que salga este mote. */
export const rarityOf = (n: Mix): Rarity => (n.secret ? SECRET_LEVELS[n.secret] : LEVELS.get(keyOf(n))!);

/** De más raro a más común; con la misma rareza, primero la racha más larga y después el más nuevo. */
export const byRarity = <T extends { nickname: Nickname; streak: number }>(list: T[]): T[] =>
  [...list].sort((a, b) => RARITIES.indexOf(rarityOf(b.nickname)) - RARITIES.indexOf(rarityOf(a.nickname)) || b.streak - a.streak || b.nickname.month.localeCompare(a.nickname.month));
