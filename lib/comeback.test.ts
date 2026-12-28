import assert from "node:assert/strict";
import { test } from "node:test";
import { planComeback, recentDistinct, stepsBack, suggestedCut } from "./comeback";
import type { HevyWorkout } from "./hevy";

const set = (weight_kg: number | null, reps: number | null, type = "normal") => ({ type, weight_kg, reps });
const workout = (id: string, exercises: [string, ReturnType<typeof set>[]][]): HevyWorkout => ({
  id, title: id, start_time: "", end_time: "",
  exercises: exercises.map(([t, sets]) => ({ title: t, exercise_template_id: t, sets })),
});

test("cuanto más largo el parón, más suave la vuelta", () => {
  assert.deepEqual([5, 9, 10, 21, 22, 80].map(suggestedCut), [5, 5, 15, 15, 20, 20]);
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

test("la vuelta enseña los pasos hasta el peso de antes", () => {
  const steps = (days: number) => stepsBack(days, suggestedCut(days));
  assert.deepEqual(steps(6), [95, 100]);
  assert.deepEqual(steps(12), [85, 90, 100]);
  assert.deepEqual(steps(24), [80, 90, 100]);
  assert.deepEqual(steps(90), [80, 85, 92, 100]);
  assert.deepEqual(stepsBack(24, 0), [100]);
  assert.deepEqual(stepsBack(24, 10), [90, 100]);
});
