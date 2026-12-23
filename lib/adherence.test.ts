import assert from "node:assert/strict";
import { test } from "node:test";
import { compareToRoutine, routineStatus, weeklyAttendance } from "./adherence";
import type { HevyRoutine, HevyWorkout } from "./hevy";

const NOW = Date.UTC(2026, 11, 23, 20);
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const sets = (n: number, type = "normal") => Array.from({ length: n }, () => ({ type, weight_kg: 50, reps: 8 }));
const exercise = (id: string, n: number, type?: string) => ({ title: id, exercise_template_id: id, sets: sets(n, type) });
const workout = (days: number, routine_id: string | null, exercises = [exercise("squat", 3)]): HevyWorkout =>
  ({ id: `w${days}`, title: "", start_time: ago(days), end_time: ago(days), routine_id, exercises });
const legs: HevyRoutine = { id: "legs", title: "Pierna", exercises: [exercise("squat", 3), exercise("curl", 3), exercise("calf", 2)] };

test("cuenta los entrenos de cada bloque de 7 días", () => {
  // Cada dos días durante 10 semanas, pero nada en los últimos 7 días.
  const dates = Array.from({ length: 35 }, (_, i) => ago(8 + i * 2));
  const result = weeklyAttendance(dates, NOW)!;
  assert.equal(result.usual, 4);
  assert.equal(result.weeks[0].done, 0);
  assert.ok(result.weeks[1].done >= 3);
});

test("sin historial suficiente no juzga", () => {
  assert.equal(weeklyAttendance([ago(1), ago(3)], NOW), null);
});

test("detecta series que faltan y ejercicios saltados", () => {
  const result = compareToRoutine(workout(0, "legs", [exercise("squat", 5), exercise("curl", 2)]), legs);
  assert.deepEqual(result, { setsDone: 5, setsPlanned: 8, skipped: ["calf"] });
});

test("un calentamiento no cuenta como serie hecha", () => {
  assert.deepEqual(compareToRoutine(workout(0, "legs", [exercise("squat", 3, "warmup")]), legs).skipped, ["squat", "curl", "calf"]);
});

test("el mismo ejercicio repetido en la rutina no se cuenta dos veces", () => {
  const routine: HevyRoutine = { id: "r", title: "r", exercises: [exercise("squat", 3), exercise("squat", 3)] };
  assert.deepEqual(compareToRoutine(workout(0, "r"), routine), { setsDone: 3, setsPlanned: 6, skipped: ["squat"] });
});

test("avisa de una rutina que ya tocaba e ignora las abandonadas y la de vuelta", () => {
  const push: HevyRoutine = { ...legs, id: "push", title: "Empuje" };
  const old: HevyRoutine = { ...legs, id: "old", title: "Vieja" };
  const back: HevyRoutine = { ...legs, id: "back", title: "Vuelta" };
  const workouts = [
    ...Array.from({ length: 9 }, (_, i) => workout(15 + i * 5, "legs")),
    ...Array.from({ length: 9 }, (_, i) => workout(1 + i * 5, "push")),
    workout(100, "old"), workout(2, "back"), workout(3, null),
  ];
  const result = routineStatus(workouts, [push, old, back, legs], "back", NOW);
  assert.deepEqual(result.map((r) => [r.title, r.days, r.overdue]), [["Pierna", 15, true], ["Empuje", 1, false]]);
});
