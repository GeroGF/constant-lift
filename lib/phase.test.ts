import assert from "node:assert/strict";
import { test } from "node:test";
import { countedDays, endPhase, parsePhase, plan, targetForWeek, type Phase } from "./phase";

const learned = { usual: 4, limit: 5 };
const exams: Phase = { kind: "busy", days: 1, from: "2027-01-06", until: "2027-01-25", before: learned };
const build: Phase = { kind: "build", days: 5, from: "2027-01-06", until: null, before: learned };

test("en exámenes baja el objetivo y se alarga el descanso", () => {
  assert.deepEqual(plan(exams, "2027-01-10", learned), { usual: 1, limit: 11 });
  assert.equal(plan({ ...exams, days: 0 }, "2027-01-10", learned).limit, Infinity);
});

test("al acabar los exámenes vuelve lo de antes, aunque el historial diga menos", () => {
  assert.deepEqual(plan(exams, "2027-01-25", { usual: 2, limit: 9 }), learned);
  assert.deepEqual(plan(exams, "2027-04-25", { usual: 3, limit: 6 }), { usual: 3, limit: 6 });
});

test("al subir, el límite nunca es más laxo que antes", () => {
  assert.deepEqual(plan(build, "2027-01-10", learned), { usual: 5, limit: 4 });
});

test("cada semana usa el objetivo que tenía entonces", () => {
  assert.equal(targetForWeek(exams, "2026-12-28", "2027-01-03", 2), 4);
  assert.equal(targetForWeek(exams, "2027-01-04", "2027-01-10", 2), 1);
  assert.equal(targetForWeek(exams, "2027-01-25", "2027-01-31", 2), 4);
  assert.equal(targetForWeek(build, "2027-01-04", "2027-01-10", 4), 4);
  assert.equal(targetForWeek(build, "2027-01-11", "2027-01-17", 4), 5);
});

test("terminar una fase el mismo día la borra; otro día, la recuerda", () => {
  assert.equal(endPhase(exams, "2027-01-06"), null);
  assert.equal(endPhase(exams, "2027-01-15")!.until, "2027-01-15");
});

test("avisar de exámenes pone el contador a cero, y volver de ellos también", () => {
  assert.equal(countedDays(exams, "2027-01-06", 6), 0);
  assert.equal(countedDays(exams, "2027-01-18", 18), 12);
  assert.equal(countedDays(exams, "2027-01-25", 25), 0);
  assert.equal(countedDays(exams, "2027-01-30", 2), 2);
  assert.equal(countedDays(build, "2027-01-10", 6), 6);
});

test("ignora datos guardados estropeados", () => {
  assert.equal(parsePhase('{"kind":"busy","days":99}'), null);
  assert.equal(parsePhase("x"), null);
  assert.deepEqual(parsePhase(JSON.stringify(exams)), exams);
});

test("se puede progresar con los días de siempre, sin más presión", () => {
  const same: Phase = { ...build, days: 4 };
  assert.deepEqual(plan(same, "2027-01-10", learned), learned);
});
