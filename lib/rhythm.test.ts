import assert from "node:assert/strict";
import { test } from "node:test";
import type { ExerciseTemplate, HevyWorkout } from "./hevy";
import { muscleStatus } from "./muscles";
import { musclesPastRest, stageAt } from "./what-if";
import { breakLevel, daysSince, getRhythm, goalFrom, pastBreaks, weeklyPace } from "./rhythm";

const START = Date.UTC(2026, 8, 1, 18);
const at = (day: number) => new Date(START + day * 86_400_000).toISOString();
/** Lunes, martes, jueves y viernes durante `weeks` semanas. */
const fourPerWeek = (weeks: number, from = 0) =>
  Array.from({ length: weeks }, (_, w) => [0, 1, 3, 4].map((d) => at(from + w * 7 + d))).flat();

test("aprende el ritmo de quien entrena 4 días por semana", () => {
  const dates = fourPerWeek(8);
  assert.equal(weeklyPace(dates)! > 3.8 && weeklyPace(dates)! < 4.4, true);
  assert.equal(getRhythm(dates)!.limit, 5);
});

test("a quien entrena una vez por semana no le avisa a los 7 días", () => {
  const dates = Array.from({ length: 12 }, (_, i) => at(i * 7));
  assert.equal(getRhythm(dates)!.limit, 11);
});

test("con menos de 4 semanas de datos no opina", () => {
  assert.equal(getRhythm(fourPerWeek(3)), null);
  assert.equal(getRhythm([]), null);
});

test("detecta un parón pasado y no los fines de semana normales", () => {
  const dates = [...fourPerWeek(6), ...fourPerWeek(3, 56)];
  const breaks = pastBreaks(dates);
  assert.equal(breaks.length, 1);
  assert.equal(breaks[0].days, 17);
  assert.equal(breaks[0].alertDay, 5);
});

test("el orden de las fechas y dos sesiones el mismo día no cambian nada", () => {
  const dates = fourPerWeek(8);
  const twice = new Date(Date.parse(dates[0]) + 3_600_000).toISOString();
  assert.deepEqual(getRhythm([...dates, twice].reverse()), getRhythm(dates));
});

test("días completos desde el último entreno", () => {
  assert.equal(daysSince(at(0), Date.parse(at(2)) - 1), 1);
});

test("los músculos secundarios cuentan y los calentamientos no", () => {
  const templates: ExerciseTemplate[] = [
    { id: "bench", primary_muscle_group: "chest", secondary_muscle_groups: ["triceps"] },
    { id: "squat", primary_muscle_group: "quadriceps", secondary_muscle_groups: [] },
  ];
  const workout = (day: number, id: string, type = "normal"): HevyWorkout => ({
    id: `${id}${day}`, title: "", start_time: at(day), end_time: at(day),
    exercises: [{ title: id, exercise_template_id: id, sets: [{ type, weight_kg: 1, reps: 1 }] }],
  });
  const workouts = [
    ...Array.from({ length: 12 }, (_, i) => workout(i * 4, "bench")),
    ...Array.from({ length: 8 }, (_, i) => workout(i * 4, "squat")),
    workout(44, "squat", "warmup"),
  ];
  const status = muscleStatus(workouts, templates, Date.parse(at(45)));
  assert.deepEqual(status.map((m) => [m.name, m.days, m.overdue]), [
    ["Quads", 17, true], ["Chest", 1, false], ["Triceps", 1, false],
  ]);
});

test("las etapas del simulador cambian en los días correctos", () => {
  assert.deepEqual([4, 5, 20, 21, 55, 56].map((d) => stageAt(d, 5)), ["rest", "longer", "longer", "slipping", "slipping", "likely"]);
  assert.equal(stageAt(21, 30), "slipping");
});

test("el simulador suma los días que cada músculo ya llevaba", () => {
  const muscles = [{ name: "Chest", days: 3, limit: 8 }, { name: "Quads", days: 0, limit: 8 }];
  assert.deepEqual(musclesPastRest(muscles, 5), ["Chest"]);
  assert.deepEqual(musclesPastRest(muscles, 8), ["Chest", "Quads"]);
});

test("el parón se agrava según el ritmo de cada persona", () => {
  assert.deepEqual([4, 5, 9, 10, 19, 20].map((d) => breakLevel(d, 5)), [0, 1, 1, 2, 2, 3]);
  assert.deepEqual([10, 11, 22, 44].map((d) => breakLevel(d, 11)), [0, 1, 2, 3]);
  assert.equal(breakLevel(200, Infinity), 0);
});

test("un parón no baja el objetivo al volver", () => {
  const day = 86_400_000;
  const end = Date.UTC(2026, 11, 25, 18);
  /** 12 semanas de 4 entrenos que acabaron hace `ago` días. */
  const before = (ago: number) => Array.from({ length: 48 }, (_, i) => new Date(end - (ago + Math.floor(i / 4) * 7 + [0, 1, 3, 4][i % 4]) * day).toISOString());
  assert.equal(Math.round(weeklyPace(before(0))!), 4);
  for (const ago of [10, 24, 40]) assert.equal(Math.round(weeklyPace([new Date(end).toISOString(), ...before(ago)])!), 4, `${ago} días`);
});

test("entrenar menos de verdad sí baja el objetivo", () => {
  const day = 86_400_000;
  const end = Date.UTC(2026, 11, 25, 18);
  const four = Array.from({ length: 24 }, (_, i) => new Date(end - (56 + Math.floor(i / 4) * 7 + [0, 1, 3, 4][i % 4]) * day).toISOString());
  const two = Array.from({ length: 16 }, (_, i) => new Date(end - (Math.floor(i / 2) * 7 + (i % 2) * 3) * day).toISOString());
  assert.equal(Math.round(weeklyPace([...two, ...four])!), 2);
});

test("el objetivo es lo que se cumple casi siempre", () => {
  assert.deepEqual([0.4, 1.2, 3.5, 3.8, 4.3, 5.5].map(goalFrom), [1, 1, 3, 4, 4, 5]);
});
