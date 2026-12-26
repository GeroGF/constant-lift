import assert from "node:assert/strict";
import { test } from "node:test";
import { getProgress, goalByWeek } from "./band";
import type { Marks } from "./marks";
import type { Part } from "./muscles";
import { cleanNote, parseNote, type Note } from "./note";
import { findTrophies, keep, parseEarned, toCelebrate } from "./trophies";

const NOW = new Date(2026, 11, 25, 20).getTime();
/** 4 entrenos por semana, del lunes al jueves, en estas semanas: 1 es la pasada. */
const weeks = (from: number, to: number, hour = 18) =>
  Array.from({ length: to - from + 1 }, (_, k) => [0, 1, 2, 3].map((d) => new Date(2026, 11, 21 - (to - k) * 7 + d, hour).toISOString())).flat();
const find = (dates: string[], { marks = {}, letters = [], parts = ["push"], capped = false }: { marks?: Marks; letters?: Note[]; parts?: Part[]; capped?: boolean } = {}) =>
  findTrophies({
    workouts: dates.map((start) => ({ start, parts })), capped, marks, letters, today: "2026-12-25",
    history: getProgress(dates, goalByWeek(dates, NOW), marks, null, false, NOW).history,
  });

test("cada trofeo lleva el día real en que se ganó", () => {
  const t = find(weeks(1, 30));
  assert.equal(t.first!.first, "2026-05-25");
  assert.equal(t.month!.first, "2026-06-18", "el último entreno de la cuarta semana");
  assert.equal(t.flame!.first, "2026-07-30");
  assert.equal(t.gold!.first, "2026-09-10");
  assert.equal(t.hundred!.first, "2026-11-12");
  assert.equal(t.ten!.first, "2026-06-09");
  assert.equal(t.silver!.first, "2026-08-13");
  assert.equal(t.diamond!.first, "2026-11-19");
  for (const id of ["early", "night", "legs", "back", "unbroken", "newyear", "weekend", "short", "long", "whole", "rest", "note"] as const) assert.equal(t[id], undefined, id);
});

test("volver tras una semana sin entrenar da trofeo; estar parado, no", () => {
  const before = weeks(6, 20);
  assert.equal(find(before).back, undefined);
  assert.equal(find([...before, ...weeks(1, 1)]).back!.first, "2026-12-14");
  const on = (...days: number[]) => days.map((d) => new Date(2026, 11, d, 18).toISOString());
  assert.equal(find(on(1, 8, 15)).back, undefined, "ir una vez por semana no es un parón");
  assert.equal(find(on(1, 9)).back!.first, "2026-12-09", "siete días enteros sin ir");
});

test("la hora, la duración, el finde y Año Nuevo", () => {
  const at = (start: Date, minutes: number) => ({ start: start.toISOString(), end: new Date(+start + minutes * 60_000).toISOString() });
  const facts = (workouts: ReturnType<typeof at>[]) => findTrophies({ workouts, capped: false, marks: {}, letters: [], today: "2026-12-25", history: [] });
  const t = facts([at(new Date(2026, 0, 3, 6), 25), at(new Date(2026, 0, 4, 22), 95), at(new Date(2026, 0, 6, 12), 60)]);
  assert.deepEqual(t.newyear, { first: "2026-01-03", last: "2026-01-03", times: 1 });
  assert.equal(t.weekend!.first, "2026-01-04");
  assert.deepEqual([t.early!.times, t.night!.times, t.short!.times, t.long!.times], [1, 1, 1, 1]);
  assert.equal(facts([at(new Date(2026, 5, 3, 12), 2)]).short, undefined, "dos minutos es un error, no un entreno");
  assert.equal(facts([at(new Date(2026, 5, 3, 12), 900)]).long, undefined, "se dejó el cronómetro en marcha");
});

test("músculos, ejercicios y mejor mes", () => {
  assert.equal(find(weeks(1, 8), { parts: ["legs"] }).legs!.first, "2026-11-19");
  assert.equal(find(weeks(1, 8)).push!.first, "2026-12-07");
  const dates = weeks(1, 6);
  const history = getProgress(dates, goalByWeek(dates, NOW), {}, null, false, NOW).history;
  const kinds: Part[] = ["push", "pull", "legs", "push"];
  const t = findTrophies({ workouts: dates.map((start, i) => ({ start, parts: i < 20 ? [] : [kinds[i - 20]], exercises: i < 20 ? [] : Array.from({ length: 10 }, (_, k) => `${i}-${k}`) })), capped: false, marks: {}, letters: [], today: "2026-12-25", history });
  assert.equal(t.whole!.first, "2026-12-16");
  const full = find(weeks(1, 8), { parts: ["push", "pull", "legs"] });
  assert.equal(full.whole!.first, "2026-10-26", "un día de cuerpo entero ya lo toca todo");
  assert.ok(full.push && full.pull && full.legs);
  assert.equal(t.explorer!.first, "2026-12-16");
  const month = (m: number, n: number) => Array.from({ length: n }, (_, i) => new Date(2026, m, 1 + i * 2, 18).toISOString());
  assert.equal(find([...month(5, 3), ...month(6, 5)]).record, undefined, "el segundo mes aún no tiene con qué compararse");
  assert.deepEqual(find([...month(5, 3), ...month(6, 5), ...month(7, 7)]).record, { first: "2026-08-11", last: "2026-08-11", times: 1 });
});

test("vacaciones ya empezadas y el mensaje", () => {
  const t = find(weeks(1, 8), { marks: { "2026-12-12": "holiday", "2026-12-13": "holiday", "2026-12-30": "holiday" }, letters: [{ text: "Sigue", date: "2026-10-20", weeks: 3 }, { text: "Otra", date: "2026-11-30", weeks: 5 }] });
  assert.deepEqual(t.rest, { first: "2026-12-12", last: "2026-12-12", times: 1 });
  assert.deepEqual(t.note, { first: "2026-10-20", last: "2026-11-30", times: 2 });
});

test("si faltan los entrenos más antiguos, no se inventa la fecha", () => {
  const t = find(weeks(1, 30), { capped: true });
  assert.equal(t.first!.first, "");
  assert.equal(t.hundred!.first, "");
});

test("cuenta cuántas veces se gana cada uno", () => {
  const t = find(weeks(1, 30));
  assert.deepEqual([t.month!.times, t.flame!.times, t.hundred!.times, t.gold!.times], [7, 3, 1, 1]);
  assert.equal(t.month!.last, "2026-12-03");
  const twice = find([...weeks(20, 34), ...weeks(8, 16), ...weeks(1, 5)]);
  assert.equal(twice.back!.times, 2);
  assert.equal(find(weeks(1, 3, 6)).early!.times, 12);
  assert.equal(find(weeks(1, 60)).year!.first, "2026-10-27");
});

test("lo ya ganado no se pierde ni baja", () => {
  const had = { back: { first: "2025-01-10", last: "2025-06-01", times: 4 }, gold: { first: "2025-03-01", last: "2025-03-01", times: 1 } };
  const all = keep({ back: { first: "2026-12-14", last: "2026-12-14", times: 1 } }, had);
  assert.deepEqual(all.back, { first: "2025-01-10", last: "2026-12-14", times: 4 });
  assert.deepEqual(all.gold, had.gold);
});

test("lo guardado se comprueba antes de usarlo", () => {
  assert.deepEqual(parseEarned('{"first":{"first":"","last":"2026-05-25","times":1},"oro":{"first":"2026-01-01","last":"2026-01-01","times":1},"gold":"2026-01-01"}'), { first: { first: "", last: "2026-05-25", times: 1 } });
  assert.equal(parseEarned("{mal"), null);
  assert.equal(cleanNote(`  a\n\n b ${"x".repeat(300)}`).length, 140);
  assert.deepEqual(parseNote('{"text":" hola\\nyo ","date":"2026-12-02","weeks":14}'), { text: "hola yo", date: "2026-12-02", weeks: 14 });
  for (const bad of ["null", '{"text":"","date":"2026-12-02","weeks":1}', '{"text":"a","date":"ayer","weeks":1}', '{"text":"a","date":"2026-12-02","weeks":-1}']) assert.equal(parseNote(bad), null);
});

test("se felicita lo nuevo y lo repetido, y nada más", () => {
  const win = (times: number) => ({ first: "2026-12-01", last: "2026-12-20", times });
  const seen = { first: win(1), weekend: win(2) };
  assert.deepEqual(toCelebrate(seen, seen), []);
  assert.deepEqual(toCelebrate({ ...seen, weekend: win(3), ten: win(1), month: win(1) }, seen), ["month", "ten", "weekend"]);
});
