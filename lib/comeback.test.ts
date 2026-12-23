import assert from "node:assert/strict";
import { test } from "node:test";
import { lighter, planComeback, recentDistinct, showWeight, suggestedCut } from "./comeback";
import type { HevyWorkout } from "./hevy";

const set = (weight_kg: number | null, reps: number | null, type = "normal") => ({ type, weight_kg, reps });
const workout = (id: string, exercises: [string, ReturnType<typeof set>[]][]): HevyWorkout => ({
  id, title: id, start_time: "", end_time: "",
  exercises: exercises.map(([t, sets]) => ({ title: t, exercise_template_id: t, sets })),
});

test("cuanto más largo el parón, más suave la vuelta", () => {
  assert.deepEqual([5, 9, 10, 21, 22, 80].map(suggestedCut), [5, 5, 15, 15, 20, 20]);
});

test("redondea hacia abajo a pesos que existen", () => {
  assert.equal(lighter(100, 20, "kg"), 80);
  assert.equal(lighter(62.5, 10, "kg"), 55);
  assert.equal(lighter(1, 40, "kg"), 1);
  assert.equal(showWeight(lighter(102.06, 20, "lb"), "lb"), "180 lb");
});

test("nunca propone más peso que antes", () => {
  for (const unit of ["kg", "lb"] as const)
    for (let w = 0.5; w < 200; w += 0.5) assert.ok(lighter(w, 10, unit) <= w);
});

test("mitad de series, sin calentamientos, y respeta peso corporal y asistidos", () => {
  const plan = planComeback(
    workout("a", [
      ["squat", [set(40, 10, "warmup"), set(100, 8), set(100, 7), set(100, 6)]],
      ["pushup", [set(null, 12)]],
      ["assisted", [set(30, 8), set(30, 8)]],
      ["onlywarmup", [set(20, 10, "warmup")]],
    ]), 20, "kg", new Set(["assisted"]),
  );
  assert.deepEqual(plan.map((e) => e.sets.map((s) => [s.weight_kg, s.reps])), [
    [[80, 8], [80, 7]], [[null, 12]], [[30, 8]],
  ]);
});

test("no repite el mismo entreno en la lista", () => {
  const list = [workout("1", [["x", [set(1, 1)]]]), workout("2", [["x", [set(2, 1)]]]), workout("3", [["y", [set(1, 1)]]])];
  assert.deepEqual(recentDistinct(list).map((w) => w.id), ["1", "3"]);
});
