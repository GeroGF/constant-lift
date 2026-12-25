import assert from "node:assert/strict";
import { test } from "node:test";
import { getStreak, lookFor } from "./band";
import { demoView, SCENARIOS } from "./demo";
import { LANGUAGES, type Lang } from "./i18n";
import { readyToGoUp } from "./phase";
import { breakLevel } from "./rhythm";

const now = Date.UTC(2027, 0, 20, 19);

test("la demo recorre los cuatro estados del gato con los cálculos de verdad", () => {
  const views = SCENARIOS.map((days) => demoView("en", days, now));
  assert.deepEqual(views.map((v) => v.days), [...SCENARIOS]);
  assert.deepEqual(views.map((v) => [v.limit, v.usual]), views.map(() => [5, 4]));
  assert.deepEqual(views.map((v) => breakLevel(v.days, v.limit!)), [0, 1, 2, 3]);
});

test("en la demo, volver después de 24 días enciende el amanecer", () => {
  const v = demoView("en", "back", now);
  const s = getStreak(v.workouts.map((w) => w.start_time), {}, null, false, now);
  assert.equal(v.days, 0);
  assert.equal(v.usual, 4, "el objetivo no baja por haber parado");
  assert.equal(lookFor(s.weeks, s.best), "sunrise");
});

test("la demo enseña algo en todas las pestañas", () => {
  const v = demoView("es", 0, now);
  assert.equal(v.routines!.length, 3);
  assert.ok(v.routines!.some((r) => r.skipped.length > 0));
  assert.ok(v.muscles!.length >= 7);
  assert.ok(v.gaps.length >= 1);
  assert.ok(v.comeback.length >= 3);
  assert.ok(readyToGoUp(v.workouts, v.assisted, "kg", now).length > 0);
});

test("la demo tiene todos los nombres en cada idioma", () => {
  for (const lang of Object.keys(LANGUAGES) as Lang[]) {
    for (const w of demoView(lang, 0, now).workouts) {
      assert.ok(w.title && w.exercises.every((e) => e.title), lang);
    }
  }
});
