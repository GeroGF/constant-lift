import assert from "node:assert/strict";
import { test } from "node:test";
import { timeAway, emptyRun, nextTrip, parseMarks, setMarks, setTrip, shiftDay, tripAt, unexplainedDays, weekTarget } from "./marks";

test("un descanso planeado no cuenta como día perdido", () => {
  assert.equal(unexplainedDays(6, "2026-12-17", "2026-12-23", {}), 6);
  assert.equal(unexplainedDays(6, "2026-12-17", "2026-12-23", { "2026-12-20": "rest", "2026-12-21": "sick" }), 4);
});

test("volver de vacaciones empieza de cero", () => {
  const marks = setTrip({}, { from: "2026-12-20", days: 10 });
  assert.equal(unexplainedDays(9, "2026-12-16", "2026-12-25", marks), 0);
  assert.equal(unexplainedDays(14, "2026-12-16", "2026-12-30", marks), 1);
  assert.equal(unexplainedDays(18, "2026-12-16", "2027-01-03", marks), 5);
});

test("un entreno sin apuntar reinicia la cuenta", () => {
  assert.equal(unexplainedDays(6, "2026-12-17", "2026-12-23", { "2026-12-22": "trained", "2026-12-19": "rest" }), 1);
});

test("las marcas anteriores al último entreno o futuras no afectan", () => {
  assert.equal(unexplainedDays(2, "2026-12-21", "2026-12-23", { "2026-12-15": "rest", "2026-12-25": "holiday" }), 2);
});

test("encuentra el parón entero sin salirse de los entrenos ni de hoy", () => {
  const trained = new Set(["2026-12-10", "2026-12-15"]);
  assert.deepEqual(emptyRun("2026-12-12", trained, "2026-12-01", "2026-12-23"), ["2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14"]);
  assert.equal(emptyRun("2026-12-20", trained, "2026-12-01", "2026-12-23").at(-1), "2026-12-23");
  assert.deepEqual(emptyRun("2026-12-10", trained, "2026-12-01", "2026-12-23"), []);
});

test("diez días de vacaciones se marcan solos, aunque cambien de mes", () => {
  const ten = setTrip({}, { from: "2026-12-28", days: 10 });
  assert.equal(Object.keys(ten).length, 10);
  assert.deepEqual(tripAt(ten, "2027-01-02"), { from: "2026-12-28", days: 10 });
  assert.equal(shiftDay("2026-12-28", 10), "2027-01-07");
});

test("cambiar unas vacaciones no deja días sueltos ni pisa un entreno apuntado", () => {
  const before = { from: "2026-12-28", days: 10 };
  const marks = setTrip({ "2026-12-30": "trained" }, before);
  assert.equal(marks["2026-12-30"], "trained");
  const moved = setTrip(setTrip({}, before), { from: "2027-01-05", days: 2 }, before);
  assert.deepEqual(moved, { "2027-01-05": "holiday", "2027-01-06": "holiday" });
  assert.deepEqual(setTrip(moved, null, { from: "2027-01-05", days: 2 }), {});
});

test("encuentra las vacaciones de ahora antes que las siguientes", () => {
  const marks = setTrip(setTrip({}, { from: "2026-12-20", days: 6 }), { from: "2027-02-01", days: 3 });
  assert.deepEqual(nextTrip(marks, "2026-12-24"), { from: "2026-12-20", days: 6 });
  assert.deepEqual(nextTrip(marks, "2026-12-26"), { from: "2027-02-01", days: 3 });
  assert.equal(nextTrip(marks, "2027-03-01"), null);
});

test("marca, desmarca e ignora datos guardados estropeados", () => {
  assert.deepEqual(setMarks({ "2026-12-01": "rest" }, ["2026-12-01"], null), {});
  assert.deepEqual(parseMarks('{"2026-12-01":"rest","x":"rest","2026-12-02":"toString"}'), { "2026-12-01": "rest" });
  assert.deepEqual(parseMarks("roto"), {});
});

test("los descansos normales no bajan el objetivo; una semana casi entera fuera, sí", () => {
  assert.deepEqual([0, 3, 4, 5, 7].map((d) => weekTarget(4, d)), [4, 4, 3, 2, 0]);
});

test("el motivo de un parón es el que más días tiene, y un entreno sin apuntar lo reinicia", () => {
  const marks = { "2026-12-10": "holiday", "2026-12-12": "holiday", "2026-12-13": "holiday", "2026-12-14": "sick" } as const;
  assert.deepEqual(timeAway(10, "2026-12-11", "2026-12-21", marks), { days: 10, reason: "holiday" });
  assert.deepEqual(timeAway(10, "2026-12-11", "2026-12-21", { ...marks, "2026-12-13": "trained" }), { days: 8, reason: "sick" });
  assert.deepEqual(timeAway(10, "2026-12-11", "2026-12-21", {}), { days: 10, reason: null });
});
