import assert from "node:assert/strict";
import { test } from "node:test";
import { getStreak, lookFor } from "./band";
import { demoView, SCENARIOS } from "./demo";
import { LANGUAGES, type Lang } from "./i18n";
import { adviceFor } from "./gaps";
import { planNext, whoseTurn } from "./next";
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
  assert.equal(lookFor("white", s), "sunrise");
});

test("la demo enseña algo en todas las pestañas", () => {
  const v = demoView("es", 0, now);
  assert.ok(v.muscles!.length >= 7);
  assert.ok(v.gaps.length >= 1);
  assert.ok(v.comeback.length >= 3);
  const turn = whoseTurn(v.workouts, v.kinds, now)!;
  const changes = turn.groups.flatMap(({ group }) => planNext(v, group, "build", "kg", now)!.exercises.map((e) => e.change));
  assert.deepEqual(turn.groups.map((g) => g.group).sort(), ["legs", "pull", "push"]);
  const advice = (group: "push" | "legs", skip: string[] = []) => adviceFor(v, group, planNext(v, group, "keep", "kg", now)!, "keep", now, skip)!;
  assert.deepEqual([advice("push").muscle, advice("push").why, advice("push").options[0]], ["Core", "gap", "plank"]);
  assert.ok(advice("push").options.length > 3, "y otros para elegir");
  assert.equal(advice("legs", ["Core"]).muscle, "Glutes", "sin core, lo que va más corto en pierna");
  assert.ok(["ready", "more", "tough"].every((c) => changes.includes(c as "ready")), `se ve algo que sube y algo que baja: ${changes}`);
  assert.equal(planNext(v, "push", "keep", "kg", now)!.stuck?.id, "bench");
  assert.equal(planNext(v, "push", "keep", "kg", now)!.stuck?.swap?.exercise_template_id, "dumbbells", "y otro por el que cambiarlo");
  assert.equal(planNext(v, "legs", "keep", "kg", now)!.stuck, null, "en pierna no hay nada atascado");
});

test("la demo tiene todos los nombres en cada idioma", () => {
  for (const lang of Object.keys(LANGUAGES) as Lang[]) {
    for (const w of demoView(lang, 0, now).workouts) {
      assert.ok(w.title && w.exercises.every((e) => e.title), lang);
    }
  }
});
