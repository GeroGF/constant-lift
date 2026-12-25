import assert from "node:assert/strict";
import { test } from "node:test";
import { bandFor, getStreak, lookFor, nextBand, parseSeen } from "./band";
import type { Marks } from "./marks";
import type { Phase } from "./phase";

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

test("las cintas van en orden y la última no tiene siguiente", () => {
  assert.deepEqual([0, 1, 2, 4, 8, 12, 20, 32, 48, 500].map(bandFor), ["white", "white", "yellow", "orange", "green", "blue", "brown", "black", "gold", "gold"]);
  assert.equal(nextBand("green"), "blue");
  assert.equal(nextBand("gold"), null);
});

test("quien vuelve tras perder la racha lleva el amanecer hasta la amarilla", () => {
  assert.equal(lookFor(1, 8), "sunrise");
  assert.equal(lookFor(0, 8), "white", "aún no ha vuelto");
  assert.equal(lookFor(2, 8), "yellow");
  assert.equal(lookFor(1, 1), "white", "quien empieza no vuelve de nada");
});

test("lo guardado en el navegador se comprueba antes de usarlo", () => {
  assert.equal(parseSeen("{mal"), null);
  assert.equal(parseSeen('{"best":3,"band":"pink"}'), null);
  assert.deepEqual(parseSeen('{"best":3,"band":"yellow"}'), { best: 3, band: "yellow" });
});
