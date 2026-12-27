import assert from "node:assert/strict";
import { test } from "node:test";
import { bandFor, coatFor, getProgress, getStreak, goalByWeek, lookFor, parseSeen } from "./band";
import type { Marks } from "./marks";
import { startPhase, type Phase } from "./phase";

const NOW = new Date(2026, 11, 25, 20).getTime(); // viernes
/** Un entreno el miércoles de cada una de estas semanas: 0 es esta, 1 la pasada… */
const weeks = (...ago: number[]) => ago.map((n) => new Date(2026, 11, 23 - n * 7, 18).toISOString());
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const streak = (dates: string[], marks: Marks = {}, phase: Phase | null = null, injured = false) => getStreak(dates, marks, phase, injured, NOW);
const days = (from: number, to: number, reason: "holiday" | "sick" | "rest" | "trained") =>
  Object.fromEntries(range(from, to).map((d) => [`2026-12-${String(d).padStart(2, "0")}`, reason])) as Marks;

test("cuenta semanas seguidas con al menos un entreno, como Hevy", () => {
  assert.equal(streak(weeks(...range(0, 9))).weeks, 10);
  assert.equal(streak([...weeks(...range(0, 4)), ...weeks(...range(0, 4))]).weeks, 5, "dos entrenos en una semana son una semana");
});

test("una semana entera sin entrenar la pone a cero, y el récord se queda", () => {
  const s = streak(weeks(0, ...range(2, 9)));
  assert.deepEqual([s.weeks, s.best, s.open], [1, 8, false]);
  assert.equal(streak(weeks(...range(2, 9))).weeks, 0);
});

test("esta semana aún no ha terminado: no rompe la racha", () => {
  const s = streak(weeks(...range(1, 6)));
  assert.equal(s.weeks, 6);
  assert.deepEqual(s.thisWeek, Array(7).fill(false));
  assert.equal(s.frozen, false);
});

test("vacaciones y enfermedad la congelan; descansar porque sí, no", () => {
  const dates = weeks(0, ...range(2, 9));
  assert.equal(streak(dates, days(14, 20, "holiday")).weeks, 9);
  assert.equal(streak(dates, days(16, 16, "sick")).weeks, 9);
  assert.equal(streak(dates, days(14, 20, "rest")).weeks, 1);
  assert.equal(streak(dates, days(15, 15, "trained")).weeks, 10);
});

test("una lesión la congela desde el último entreno, no antes", () => {
  const s = streak(weeks(3, 4, 5, 7), {}, null, true);
  assert.deepEqual([s.weeks, s.frozen], [3, true]);
  assert.equal(streak(weeks(3, 4, 5)).weeks, 0);
});

test("en exámenes con cero días también se congela", () => {
  const exams: Phase = { kind: "busy", days: 0, from: "2026-12-14", until: "2026-12-21", before: { usual: 3, limit: 5 } };
  assert.equal(streak(weeks(0, 2, 3), {}, exams).weeks, 3);
  assert.equal(streak(weeks(0, 2, 3), {}, { ...exams, days: 1 }).weeks, 1);
});

test("sabe qué días de esta semana se ha entrenado", () => {
  assert.deepEqual(streak(weeks(0)).thisWeek, [false, false, true, false, false, false, false]);
});

test("las cintas van en orden, y cada vez cuestan más", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 8, 9].map(bandFor), ["white", "yellow", "orange", "green", "blue", "blue", "black", "gold", "gold"]);
});

test("después de la dorada, Rupert cambia de color y vuelve la blanca", () => {
  assert.deepEqual([9, 10, 18, 20, 50].map((w) => [coatFor(w), bandFor(w)]), [["gray", "gold"], ["orange", "white"], ["orange", "gold"], ["brown", "white"], ["gold", "white"]]);
  assert.deepEqual([coatFor(500), bandFor(500)], ["gold", "gold"], "la última no da más vueltas");
});

test("faltar baja la cinta, pero no el color", () => {
  const p = progress(train(4, ...range(4, 14)));
  assert.deepEqual([p.coat, p.band, p.weeks], ["orange", "white", 10]);
});

test("con más entrenos de los que da Hevy, sigue por donde iba", () => {
  const dates = train(4, ...range(1, 10));
  const known = { monday: "2026-12-07", weeks: 40 };
  assert.equal(getProgress(dates, goalByWeek(dates, NOW), {}, null, false, NOW, known).weeks, 41);
});

const progress = (dates: string[], marks: Marks = {}, phase: Phase | null = null, injured = false) =>
  getProgress(dates, goalByWeek(dates, NOW), marks, phase, injured, NOW);
/** `n` entrenos en cada una de estas semanas, desde el lunes. */
const train = (n: number, ...ago: number[]) => ago.flatMap((w) => Array.from({ length: n }, (_, i) => new Date(2026, 11, 21 - w * 7 + i, 18).toISOString()));

test("la cinta sube al cumplir el objetivo propio, sean 2 días o 4", () => {
  for (const n of [2, 4]) {
    const p = progress(train(n, ...range(1, 8)));
    assert.deepEqual([p.weeks, p.inBand, p.band, p.target], [8, 0, "gold", n], `${n} días`);
  }
});

test("entrenar menos de lo tuyo ni suma ni resta", () => {
  assert.equal(progress([...train(4, 1, 2, 3, 5, 6, 7, 8), ...train(1, 4)]).weeks, 7);
});

test("una semana entera sin ir baja un color, no a la blanca", () => {
  assert.equal(progress(train(4, ...range(3, 10))).band, "blue", "dos semanas: de la dorada a la azul");
  const p = progress(train(4, ...range(2, 9)));
  assert.deepEqual([p.band, p.weeks], ["black", 6]);
});

test("vacaciones y lesiones no bajan la cinta, y esta semana aún no cuenta", () => {
  const dates = train(4, ...range(2, 9));
  assert.equal(progress(dates, days(14, 20, "holiday")).band, "gold");
  assert.equal(progress(dates, {}, null, true).band, "gold");
  assert.equal(progress(train(4, ...range(1, 8))).band, "gold");
});

test("subir el ritmo no convierte en fallos las semanas de antes", () => {
  assert.ok(progress([...train(4, ...range(1, 8)), ...train(2, ...range(9, 16))]).weeks >= 14);
});

test("con pocas semanas de datos todavía no hay objetivo", () => {
  assert.deepEqual(progress(train(3, 1, 2)), { band: "white", coat: "gray", weeks: 0, inBand: 0, done: 0, target: 0, history: [] });
});

test("la semana en que se vuelve, el gato lleva el amanecer", () => {
  assert.equal(lookFor("blue", streak(weeks(0, ...range(2, 9)))), "sunrise");
  assert.equal(lookFor("blue", streak(weeks(...range(2, 9)))), "blue", "aún no ha vuelto");
  assert.equal(lookFor("blue", streak(weeks(0, 1, ...range(3, 9)))), "blue", "ya lleva dos semanas");
  assert.equal(lookFor("white", streak(weeks(0))), "white", "quien empieza no vuelve de nada");
});

test("lo guardado en el navegador se comprueba antes de usarlo", () => {
  assert.equal(parseSeen("{mal"), null);
  assert.equal(parseSeen('{"best":3,"band":"pink"}'), null);
  assert.deepEqual(parseSeen('{"best":3,"band":"yellow"}'), { best: 3, band: "yellow", coat: "gray", known: null });
  assert.equal(parseSeen('{"best":3,"band":"brown"}')?.band, "blue", "la marrón ya no existe");
  assert.deepEqual(parseSeen('{"best":3,"band":"gold","coat":"cream","known":{"monday":"2026-12-07","weeks":60}}')?.known, { monday: "2026-12-07", weeks: 60 });
});

test("la cinta no depende de lo que se elija ahora", () => {
  // Cinco días al principio, y después cuatro.
  const dates = [...train(4, ...range(0, 8)), ...train(5, ...range(9, 16))];
  const before = { usual: 4, limit: 5 };
  const now = "2026-12-25";
  const [mine, ...others] = [null, startPhase(null, now, { kind: "build", days: 4, until: null, before }), startPhase(null, now, { kind: "busy", days: 2, until: "2027-01-15", before }), startPhase(null, now, { kind: "busy", days: 0, until: "2027-01-15", before })]
    .map((phase) => progress(dates, {}, phase));
  for (const p of others) assert.deepEqual([p.band, p.weeks, p.target], [mine.band, mine.weeks, mine.target]);
});
