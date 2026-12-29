import assert from "node:assert/strict";
import { test } from "node:test";
import { bandFor, coatFor, getProgress, getStreak, goalByWeek, lookFor, parseSeen } from "./band";
import type { Marks } from "./marks";
import { keepWeek, startPhase, targetForWeek, type Phase } from "./phase";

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
    assert.deepEqual([p.weeks, p.discs, p.of, p.band, p.target], [8, 0, 2 * n, "gold", n], `${n} días`);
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
  assert.deepEqual(progress(train(3, 1, 2)), { band: "white", coat: "gray", weeks: 0, pile: 1, discs: 0, of: 1, done: 0, target: 0, extra: null, history: [] });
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

// Desde el 28 de diciembre de 2026, cada día entrenado es un disco.
const at = (...keys: string[]) => keys.map((k) => new Date(`${k}T18:00`).toISOString());
const jan = (...n: number[]) => at(...n.map((d) => `2027-01-${String(d).padStart(2, "0")}`));
const at4 = (day: string, dates: string[], marks: Marks = {}, phase: Phase | null = null, usual = 4) => {
  const now = new Date(`${day}T20:00`).getTime();
  // Cuatro semanas cumplidas antes: empieza en la cinta azul, sin discos.
  const goals = new Map(["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28", "2027-01-04", "2027-01-11", "2027-01-18"].filter((m) => m <= day).map((m) => [m, usual]));
  return getProgress([...train(4, 0, 1, 2, 3), ...dates], goals, marks, phase, false, now);
};

test("cada día entrenado pone un disco, y se queda aunque no se llegue", () => {
  const leg = at4("2026-12-29", at("2026-12-29"));
  assert.deepEqual([leg.band, leg.discs, leg.of, leg.done, leg.target], ["blue", 1, 8, 1, 4]);
  const three = at("2026-12-29", "2026-12-30", "2026-12-31");
  assert.equal(at4("2027-01-03", three).discs, 3);
  assert.equal(at4("2027-01-04", three).discs, 3, "el lunes siguen ahí");
  assert.deepEqual([at4("2027-01-08", [...three, ...jan(5)]).discs, at4("2027-01-10", [...three, ...jan(5, 6, 7, 8)]).discs], [4, 7]);
  assert.equal(at4("2027-01-12", [...three, ...jan(5, 6, 7, 8, 12)]).band, "black");
});

test("lo de antes de los discos no se recalcula", () => {
  assert.equal(progress([...train(4, 1, 2, 3, 4, 5), ...train(3, 0)]).weeks, 5);
});

test("un día de más da un disco, solo uno por semana y con objetivo de tres o más", () => {
  const week = ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"];
  const discs = (n: number, usual: number) => { const p = at4("2027-01-03", at(...week.slice(0, n)), {}, null, usual); return [p.discs, p.extra]; };
  assert.deepEqual([4, 5, 6, 7].map((n) => discs(n, 4)), [[4, "open"], [5, "done"], [5, "done"], [5, "done"]]);
  assert.deepEqual([discs(5, 1), discs(5, 2)], [[1, null], [2, null]], "un objetivo bajo no es un atajo");
  const all = at4("2027-01-03", at(...week), {}, null, 7);
  assert.deepEqual([all.weeks, all.extra], [1, null], "con siete no cabe otro");
});

test("dos entrenos el mismo día son un disco", () => {
  assert.equal(at4("2026-12-29", ["2026-12-29T09:00:00", "2026-12-29T19:00:00"].map((d) => new Date(d).toISOString())).discs, 1);
});

test("con vacaciones, cumplir lo que cabe llena la pila", () => {
  const off = Object.fromEntries(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"].map((d) => [d, "holiday"])) as Marks;
  const p = at4("2027-01-03", at("2027-01-02", "2027-01-03"), off);
  assert.deepEqual([p.target, p.discs, p.of], [2, 4, 8]);
});

test("cambiar de objetivo nunca regala un disco", () => {
  const three = at("2026-12-28", "2026-12-29", "2026-12-30");
  const before = { usual: 4, limit: 5 };
  const five = startPhase(null, "2027-01-04", { kind: "build", days: 5, until: null, before });
  assert.deepEqual([at4("2027-01-04", three, {}, five).discs, at4("2027-01-04", three, {}, five).of], [3, 10], "tres de cuatro son 3,75 de cinco");
  const back = startPhase(five, "2027-01-11", { kind: "build", days: 4, until: null, before });
  assert.equal(at4("2027-01-11", [...three, ...jan(5)], {}, back).weeks, 4.95);
});

test("con cero días de objetivo ni se gana ni se pierde", () => {
  const none = startPhase(null, "2026-12-28", { kind: "busy", days: 0, until: null, before: { usual: 4, limit: 5 } });
  assert.deepEqual([at4("2027-01-01", at("2026-12-30"), {}, none).weeks, at4("2027-01-12", [], {}, none).weeks], [4, 4]);
});

test("una semana entera sin ir baja una cinta, con sus discos", () => {
  const p = at4("2027-01-11", at("2026-12-29", "2026-12-30"));
  assert.deepEqual([p.band, p.discs], ["green", 0]);
});

test("con un año de datos al azar, los discos siempre cuadran", () => {
  let seed = 7;
  const rnd = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
  for (let run = 0; run < 200; run++) {
    const usual = 1 + rnd(7);
    const goals = new Map<string, number>();
    const dates: string[] = [];
    let last = 0;
    for (let w = 0; w < 50; w++) {
      const monday = new Date(2026, 11, 28 + w * 7);
      goals.set(`${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`, usual);
      const n = 1 + rnd(7);
      for (let d = 0; d < n; d++) dates.push(new Date(2026, 11, 28 + w * 7 + d, 18).toISOString());
      const p = getProgress(dates, goals, {}, null, false, new Date(2026, 11, 34 + w * 7, 22).getTime());
      const gained = Math.round((p.weeks - last) * usual * 1000) / 1000;
      assert.equal(gained, Math.min(n, usual) + (usual >= 3 && n > usual ? 1 : 0));
      assert.ok(Number.isInteger(p.discs) && p.discs >= 0 && p.discs < p.of + (p.band === "gold" ? 1 : 0));
      last = p.weeks;
    }
  }
});

test("los exámenes de antes siguen sin quitar nada al elegir otra cosa", () => {
  const before = { usual: 4, limit: 5 };
  const exams = startPhase(null, "2026-12-28", { kind: "busy", days: 0, until: "2027-01-11", before });
  const dates = jan(11);
  const same = at4("2027-01-12", dates, {}, exams);
  const later = startPhase(exams, "2027-01-12", { kind: "build", days: 5, until: null, before });
  assert.deepEqual([same.weeks, at4("2027-01-12", dates, {}, later).weeks], [4.25, 4.25]);
  const all = [...train(4, 0, 1, 2, 3), ...dates];
  assert.equal(getStreak(all, {}, later, false, new Date("2027-01-12T20:00").getTime()).weeks, 5, "ni la racha");
});

test("elegir el lunes después de entrenar no toca esa semana", () => {
  const before = { usual: 4, limit: 5 };
  const trained = at("2026-12-28", "2026-12-29", "2026-12-30", "2027-01-04");
  const now = at4("2027-01-04", trained);
  assert.equal(now.weeks, 5, "tres y uno: una pila");
  const five = keepWeek(startPhase(null, "2027-01-04", { kind: "build", days: 5, until: null, before }), null, "2027-01-04", 4, before)!;
  assert.deepEqual([at4("2027-01-04", trained, {}, five).weeks, targetForWeek(five, "2027-01-04", 4), targetForWeek(five, "2027-01-11", 4)], [5, 4, 5]);
  // Cambiar otra vez de idea, o quitarlo, tampoco.
  const two = keepWeek(startPhase(five, "2027-01-04", { kind: "busy", days: 2, until: "2027-02-01", before }), five, "2027-01-04", 4, before)!;
  assert.deepEqual([targetForWeek(two, "2027-01-04", 4), targetForWeek(two, "2027-01-11", 4), two.earlier!.length], [4, 2, 1]);
  const morning = startPhase(null, "2027-01-04", { kind: "build", days: 5, until: null, before });
  assert.equal(targetForWeek(keepWeek(null, morning, "2027-01-04", 4, before), "2027-01-04", 4), 5);
});
