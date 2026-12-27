// El mote del mes: el rango sale de las semanas cumplidas, el cuerpo de lo que más se ha
// entrenado y la costumbre de cuándo y cuánto se entrena. Juntos dan 175 motes distintos.
import type { Week } from "./band";
import { dayKey } from "./calendar";
import type { Kind } from "./muscles";

export const BODIES = ["push", "pull", "legs", "upper", "full"] as const;
export const HABITS = ["early", "nap", "night", "short", "long", "weekend"] as const;
export type Body = (typeof BODIES)[number];
export type Habit = (typeof HABITS)[number];
export type Nickname = {
  /** El mes del que sale, y si aún no ha terminado. */
  month: string;
  soFar: boolean;
  rank: 0 | 1 | 2 | 3 | 4;
  met: number;
  of: number;
  body: Body;
  habit: Habit | null;
};

/** Una costumbre es algo que pasa al menos la mitad de las veces. */
const OFTEN = 0.5;

type Session = { start: string; end?: string; kind?: Kind };
const monthOf = (w: { start: string }) => dayKey(new Date(w.start)).slice(0, 7);

/** `workouts` va del más antiguo al más nuevo. */
export function findNickname(workouts: Session[], history: Week[], now: number): Nickname | null {
  const current = dayKey(new Date(now)).slice(0, 7);
  // El último mes completo con entrenos. Quien acaba de empezar usa el que está en marcha.
  const month = workouts.map(monthOf).findLast((m) => m < current) ?? workouts.map(monthOf).at(-1);
  return month ? nicknameFor(month, workouts, history, current) : null;
}

/** Con menos entrenos, un mes no dice gran cosa. */
export const ENOUGH = 4;

/** El mote de cada mes ya terminado, del más antiguo al más nuevo. */
export function pastNicknames(workouts: Session[], history: Week[], now: number): Nickname[] {
  const current = dayKey(new Date(now)).slice(0, 7);
  const count = new Map<string, number>();
  for (const w of workouts) count.set(monthOf(w), (count.get(monthOf(w)) ?? 0) + 1);
  return [...count].filter(([month, n]) => month < current && n >= ENOUGH).map(([month]) => nicknameFor(month, workouts, history, current));
}

function nicknameFor(month: string, workouts: Session[], history: Week[], current: string): Nickname {
  const list = workouts.filter((w) => monthOf(w) === month);

  const weeks = history.filter((w) => w.monday.startsWith(month) && !w.excused && (!w.current || w.met));
  const met = weeks.filter((w) => w.met).length;
  const rank = weeks.length === 0 ? 0 : (Math.round((met / weeks.length) * 4) as Nickname["rank"]);

  // Con empate gana lo que se ha entrenado más tarde.
  const count = new Map<Body, number>();
  for (const { kind } of list) if (kind && kind !== "mixed") count.set(kind, (count.get(kind) ?? 0) + 1);
  const most = Math.max(...count.values());
  const body = list.findLast((w) => w.kind && w.kind !== "mixed" && count.get(w.kind) === most)?.kind as Body | undefined;

  const share = (is: (start: Date, minutes: number) => boolean) =>
    list.filter((w) => is(new Date(w.start), w.end ? (Date.parse(w.end) - Date.parse(w.start)) / 60_000 : 60)).length / list.length;
  const habits: Record<Habit, number> = {
    early: share((d) => d.getHours() >= 4 && d.getHours() < 9),
    nap: share((d) => d.getHours() >= 14 && d.getHours() < 17),
    night: share((d) => d.getHours() >= 21 || d.getHours() < 4),
    short: share((_, m) => m >= 5 && m <= 40),
    long: share((_, m) => m >= 90 && m <= 300),
    weekend: share((d) => d.getDay() === 0 || d.getDay() === 6),
  };
  const habit = HABITS.filter((h) => habits[h] >= OFTEN).sort((a, b) => habits[b] - habits[a])[0] ?? null;
  return { month, soFar: month === current, rank, met, of: weeks.length, body: body ?? "full", habit };
}

/** Lo que se guarda para saber si el mote ya se ha estrenado. */
export const nicknameId = (n: Nickname) => `${n.month}${n.soFar ? "+" : ""}`;

export const RARITIES = ["common", "uncommon", "rare", "epic", "legendary"] as const;
export type Rarity = (typeof RARITIES)[number];

// Lo a menudo que saldría cada pieza. Son estimaciones nuestras: no hay datos de toda la gente.
const RANK_ODDS = [0.12, 0.18, 0.25, 0.25, 0.2];
const BODY_ODDS: Record<Body, number> = { push: 0.28, pull: 0.22, legs: 0.18, upper: 0.2, full: 0.12 };
const HABIT_ODDS: Record<Habit | "none", number> = { none: 0.45, early: 0.12, nap: 0.06, night: 0.1, short: 0.07, long: 0.08, weekend: 0.12 };
/** De lo más raro a lo más normal, qué parte de los motes que salen cae en cada nivel. */
const SHARES: [Rarity, number][] = [["legendary", 0.03], ["epic", 0.13], ["rare", 0.33], ["uncommon", 0.6], ["common", 1]];

type Mix = Pick<Nickname, "rank" | "body" | "habit">;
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
export const rarityOf = (n: Mix): Rarity => LEVELS.get(keyOf(n))!;

/** De más raro a más común; con la misma rareza, primero la racha más larga y después el más nuevo. */
export const byRarity = <T extends { nickname: Nickname; streak: number }>(list: T[]): T[] =>
  [...list].sort((a, b) => RARITIES.indexOf(rarityOf(b.nickname)) - RARITIES.indexOf(rarityOf(a.nickname)) || b.streak - a.streak || b.nickname.month.localeCompare(a.nickname.month));
