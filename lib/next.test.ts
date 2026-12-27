import assert from "node:assert/strict";
import { test } from "node:test";
import type { HevyWorkout } from "./hevy";
import type { Kind } from "./muscles";
import { heavier, planNext, tipFor, whoseTurn, type Mode } from "./next";

const now = Date.UTC(2027, 0, 20, 20);
type Lifts = Record<string, [number, number[]]>;
let id = 0;
const kinds: Record<string, Kind> = {};
const w = (ago: number, kind: Kind, lifts: Lifts, minutes = 60): HevyWorkout => {
  const start = now - ago * 86_400_000 - 3_600_000;
  kinds[`w${++id}`] = kind;
  return {
    id: `w${id}`, title: "", start_time: new Date(start).toISOString(), end_time: new Date(start + minutes * 60_000).toISOString(),
    exercises: Object.entries(lifts).map(([k, [kg, reps]]) => ({ title: k, exercise_template_id: k, sets: reps.map((r) => ({ type: "normal", weight_kg: kg, reps: r })) })),
  };
};
const plan = (list: HevyWorkout[], kind: "push" | "pull" | "legs", mode: Mode = "build", assisted: string[] = []) => planNext({ workouts: list, kinds, assisted }, kind, mode, "kg", now)!;
const L: Lifts = { squat: [90, [8, 8]] };
const one = (e: ReturnType<typeof plan>, name: string) => {
  const x = e.exercises.find((y) => y.exercise_template_id === name)!;
  return [x.sets[0].weight_kg, x.change];
};

test("si siempre sigue el mismo orden, toca el siguiente", () => {
  const list = Array.from({ length: 12 }, (_, i) => w(1 + i * 2, (["legs", "pull", "push"] as const)[i % 3], L));
  // De más nuevo a más antiguo: pierna, tirón, empuje… Después de pierna viene empuje.
  const turn = whoseTurn(list, kinds, now)!;
  assert.deepEqual([turn.groups[0].group, turn.after], ["push", "legs"]);
});

test("sin un orden claro, toca lo que lleva más tiempo sin entrenar", () => {
  const list = (["push", "push", "legs", "pull", "legs", "pull"] as const).map((k, i) => w(1 + i * 2, k, L));
  const turn = whoseTurn(list, kinds, now)!;
  assert.deepEqual([turn.groups.map((g) => g.group), turn.after], [["pull", "legs", "push"], null]);
  assert.equal(whoseTurn([w(1, "mixed", L)], kinds, now), null);
});

test("quien alterna Pierna A y Pierna B recibe la que no hizo la última vez", () => {
  const A: Lifts = { squat: [90, [8]], legcurl: [40, [10]] };
  const B: Lifts = { deadlift: [120, [5]], lunge: [20, [10]] };
  const list = [w(2, "legs", A), w(5, "legs", B), w(9, "legs", A), w(12, "legs", B)];
  const p = plan(list, "legs");
  assert.deepEqual([p.exercises.map((e) => e.title), p.alternates, p.from], [["deadlift", "lunge"], true, list[1].start_time]);
});

test("no propone el entreno ni el ejercicio que ya dejó de hacer", () => {
  const old: Lifts = { extension: [100, [8]], press: [150, [8]] };
  const nowadays: Lifts = { squat: [90, [8]], calf: [60, [12]] };
  const list = [w(3, "legs", nowadays), w(10, "legs", nowadays), w(47, "legs", old), w(54, "legs", old)];
  assert.deepEqual(plan(list, "legs").exercises.map((e) => e.title), ["squat", "calf"]);
  // El mismo entreno, pero con un ejercicio que quitó hace tiempo.
  const slim = [w(3, "legs", { squat: [90, [8]], calf: [60, [12]] }), ...[40, 47, 54, 61].map((d) => w(d, "legs", { squat: [90, [8]], calf: [60, [12]], extension: [100, [8]] }))];
  assert.deepEqual(plan(slim, "legs").exercises.map((e) => e.title), ["squat", "calf"]);
  // Al volver de un parón largo todo es viejo, y entonces sí se propone.
  assert.equal(plan([w(47, "legs", old), w(54, "legs", old)], "legs").exercises.length, 2);
});

test("vuelve el ejercicio que casi siempre hace y se saltó la última vez", () => {
  const list = [w(2, "legs", { squat: [90, [8]], legcurl: [40, [10]] }), ...[5, 9, 12].map((d) => w(d, "legs", { squat: [90, [8]], legcurl: [40, [10]], calf: [60, [12]] }))];
  assert.deepEqual(plan(list, "legs").exercises.map((e) => e.title), ["squat", "legcurl", "calf"]);
});

test("sube lo que se repite sin perder repeticiones, y un mal día no baja nada", () => {
  const list = [
    w(1, "legs", { squat: [90, [8, 8]], bench: [80, [6, 5]], curl: [14, [10, 10]], row: [60, [8, 8]], assisted: [30, [8, 8]] }),
    w(5, "legs", { squat: [90, [8, 7]], bench: [80, [8, 8]], curl: [14, [10, 10]], row: [55, [8, 8]], assisted: [30, [8, 8]] }),
  ];
  const p = plan(list, "legs", "build", ["assisted"]);
  assert.deepEqual(["squat", "bench", "curl", "row", "assisted"].map((n) => one(p, n)), [[92.5, "ready"], [80, "repeat"], [15, "ready"], [60, null], [30, null]]);
  // Fuera de esa fase nadie empuja a subir.
  assert.deepEqual(["squat", "bench"].map((n) => one(plan(list, "legs", "keep"), n)), [[90, null], [80, "repeat"]]);
});

test("lo que lleva mucho sin hacerse vuelve con menos peso", () => {
  const old = (ago: number) => one(plan([w(ago, "legs", { squat: [100, [8, 8]] }), w(ago + 3, "legs", { squat: [100, [8, 8]] })], "legs"), "squat");
  assert.deepEqual([old(13), old(15), old(30)], [[102.5, "ready"], [90, "rusty"], [80, "rusty"]]);
});

test("con poco tiempo, tres ejercicios y menos series", () => {
  const lifts: Lifts = Object.fromEntries(["a", "b", "c", "d"].map((n) => [n, [50, [8, 8, 8, 8]]]));
  const p = plan([w(3, "push", lifts, 80), w(6, "push", lifts, 80)], "push", "busy");
  assert.deepEqual([p.exercises.length, p.exercises[0].sets.length, p.minutes], [3, 2, 30]);
});

test("los pesos que suben existen en el gimnasio, también en libras", () => {
  assert.deepEqual([heavier(90, "kg"), heavier(14, "kg")], [92.5, 15]);
  assert.equal(Math.round(heavier(100 * 0.45359237, "lb") / 0.45359237), 105);
});

test("solo baja lo que costó dos veces seguidas", () => {
  const bench = (...reps: number[]) => one(plan(reps.map((r, i) => w(1 + i * 4, "push", { bench: [80, [r, r]] })), "push"), "bench");
  assert.deepEqual(bench(5, 5, 8), [75, "tough"]);
  assert.deepEqual(bench(5, 8, 8), [80, "repeat"]);
  assert.deepEqual(bench(8, 5, 8), [82.5, "ready"], "si ya se recuperó, sigue adelante");
});

test("no propone lo que se entrenó ayer si hay algo más descansado", () => {
  // Suele ir empuje después de tirón, pero el empuje fue ayer y la pierna hace tres días.
  const list = [w(0, "pull", L), w(1, "push", L), w(3, "legs", L), ...[5, 9, 13].flatMap((d) => [w(d, "push", L), w(d + 1, "pull", L)])];
  const turn = whoseTurn([...list, w(20, "legs", L)], kinds, now)!;
  assert.deepEqual([turn.groups[0].group, turn.after], ["legs", null]);
});

const worked = {
  squat: { main: "Quads", also: ["Glutes"] }, legcurl: { main: "Hamstrings", also: [] }, calf: { main: "Calves", also: [] },
  deadlift: { main: "Hamstrings", also: ["Glutes"] }, thrust: { main: "Glutes", also: [] }, bridge: { main: "Glutes", also: [] },
};
const tip = (list: HevyWorkout[], mode: Mode = "keep") => tipFor({ workouts: list, kinds, assisted: [], worked }, "legs", mode, "kg", now);
const three = [8, 8, 8];

test("recomienda un ejercicio conocido para el músculo que menos se trabaja", () => {
  const usual: Lifts = { squat: [90, three], legcurl: [40, three], calf: [60, three] };
  const list = [w(2, "legs", usual), w(9, "legs", usual), w(40, "legs", { ...usual, thrust: [80, [10, 10, 10, 10]] }), w(47, "legs", { ...usual, thrust: [80, three] }), w(54, "legs", { ...usual, bridge: [50, three] })];
  const t = tip(list)!;
  assert.deepEqual([t.exercise.title, t.muscle, t.sets, t.top, t.topSets], ["thrust", "Glutes", 0, "Quads", 6]);
  assert.deepEqual([t.exercise.sets.length, t.exercise.sets[0].weight_kg, t.exercise.change], [3, 62.5, "rusty"]);
  const p = planNext({ workouts: list, kinds, assisted: [] }, "legs", "keep", "kg", now, t)!;
  assert.deepEqual(p.exercises.map((e) => e.title), ["squat", "legcurl", "calf", "thrust"]);
  assert.equal(tip(list, "busy"), null, "con poco tiempo no se añade nada");
});

test("no recomienda nada si no hace falta o no lo ha hecho nunca", () => {
  const even: Lifts = { squat: [90, three], legcurl: [40, three], calf: [60, three], thrust: [80, three] };
  assert.equal(tip([w(2, "legs", even), w(9, "legs", even)]), null, "todo va parejo");
  const quads: Lifts = { squat: [90, three] };
  assert.equal(tip([w(2, "legs", quads), w(9, "legs", quads)]), null, "los demás ejercicios no los conoce");
  assert.equal(tip([w(20, "legs", quads), w(27, "legs", { ...quads, legcurl: [40, three] })]), null, "primero hay que volver");
});
