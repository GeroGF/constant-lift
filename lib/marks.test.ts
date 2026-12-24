import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyRun, markHoliday, parseMarks, setMarks, unexplainedDays, weekTarget } from "./marks";

test("un descanso planeado no cuenta como día perdido", () => {
  assert.equal(unexplainedDays(6, "2026-12-17", "2026-12-23", {}), 6);
  assert.equal(unexplainedDays(6, "2026-12-17", "2026-12-23", { "2026-12-20": "rest", "2026-12-21": "holiday" }), 4);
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

test("cambiar la fecha de vuelta acorta las vacaciones", () => {
  const long = markHoliday({}, "2026-12-30", "2027-01-03");
  assert.equal(Object.keys(long).length, 4);
  assert.deepEqual(markHoliday(long, "2026-12-30", "2027-01-01"), { "2026-12-30": "holiday", "2026-12-31": "holiday" });
});

test("marca, desmarca e ignora datos guardados estropeados", () => {
  assert.deepEqual(setMarks({ "2026-12-01": "rest" }, ["2026-12-01"], null), {});
  assert.deepEqual(parseMarks('{"2026-12-01":"rest","x":"rest","2026-12-02":"toString"}'), { "2026-12-01": "rest" });
  assert.deepEqual(parseMarks("roto"), {});
});

test("los descansos normales no bajan el objetivo; una semana casi entera fuera, sí", () => {
  assert.deepEqual([0, 3, 4, 5, 7].map((d) => weekTarget(4, d)), [4, 4, 3, 2, 0]);
});
