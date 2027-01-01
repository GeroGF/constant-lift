// Que las rutinas las firmaría un entrenador: con errores al apuntar, días cortos, máximos y mil historiales distintos.
import assert from "node:assert/strict";
import { test } from "node:test";
import { forHevy, forReturn, planComeback, recentDistinct, type Unit } from "./comeback";
import { learnGym } from "./gym";
import type { HevyWorkout } from "./hevy";
import type { Kind } from "./muscles";
import { planNext } from "./next";

const NOW = Date.parse("2027-01-01T18:00:00Z");
const DAY = 86_400_000;
type Exercise = HevyWorkout["exercises"][number];
const set = (weight_kg: number | null, reps: number | null, type = "normal") => ({ type, weight_kg, reps });
const lift = (id: string, sets: Exercise["sets"], superset_id: number | null = null, title = "Bench Press (Barbell)"): Exercise => ({ title, exercise_template_id: id, superset_id, sets });
const day = (ago: number, exercises: Exercise[]): HevyWorkout => ({ id: `w${ago}`, title: "Push", start_time: new Date(NOW - ago * DAY).toISOString(), end_time: new Date(NOW - ago * DAY + 3_600_000).toISOString(), exercises });
const four = () => [1, 2, 3, 4].map(() => set(80, 8));
const before = (from: number, make: () => Exercise[]) => Array.from({ length: 10 }, (_, i) => day(from + i * 3, make()));
const easy = (list: HevyWorkout[], cut = 5, unit: Unit = "kg") => planComeback(recentDistinct(list)[0], cut, unit, new Set(), learnGym(list, unit), list);
const next = (list: HevyWorkout[], mode: "keep" | "build" | "busy" = "keep", unit: Unit = "kg") =>
  planNext({ workouts: list, kinds: Object.fromEntries(list.map((w) => [w.id, "push" as Kind])), assisted: [] }, "push", mode, unit, NOW);
const text = (sets: { weight_kg: number | null; reps: number | null }[]) => sets.map((s) => `${s.weight_kg}x${s.reps}`).join(" ");
const usual = before(9, () => [lift("b", four())]);

test("la sesión fácil no copia un cero de más, ni un intento de máximo", () => {
  assert.equal(text(easy([day(6, [lift("b", [1, 2, 3, 4].map(() => set(800, 8)))]), ...usual])[0].sets), "75x8 75x8");
  assert.equal(text(easy([day(6, [lift("b", [set(110, 1)])]), ...usual])[0].sets), "75x8 75x8");
  assert.equal(text(easy([day(6, [lift("b", [set(100, 1), set(80, 5), set(80, 5)])])])[0].sets), "75x5");
});

test("dos parones seguidos, o un día corto, no la dejan en nada", () => {
  const again = [day(6, [lift("b", [set(75, 8), set(75, 8)])]), ...before(20, () => [lift("b", four())])];
  assert.equal(text(easy(again)[0].sets), "70x8 70x8");
  const short = [day(2, [lift("b", [set(80, 8)])]), ...before(5, () => [lift("b", four())])];
  assert.equal(easy(short)[0].sets.length, 2);
  assert.equal(next(short)!.exercises[0].sets.length, 4);
});

test("quien baja las series a propósito no las recupera para siempre", () => {
  const fewer = [2, 5, 8].map((d) => day(d, [lift("b", four().slice(0, 3))]));
  assert.equal(next([...fewer, ...before(11, () => [lift("b", four())])])!.exercises[0].sets.length, 3);
});

test("de una pirámide se hacen las series que más pesan, en su orden", () => {
  assert.equal(text(easy(before(6, () => [lift("b", [set(60, 12), set(70, 10), set(80, 8)])]))[0].sets), "65x10 75x8");
});

test("el calentamiento va a la rutina, delante y sin pasarse de peso", () => {
  const list = before(6, () => [lift("b", [set(20, 15, "warmup"), set(60, 5, "warmup"), set(78, 2, "warmup"), ...four()])]);
  for (const plan of [easy(list), next(list)!.exercises]) {
    const sets = forHevy(plan)[0].sets;
    assert.deepEqual(sets.slice(0, 2).map((s) => [s.type, s.weight_kg]), [["warmup", 20], ["warmup", 60]]);
    assert.equal(sets.filter((s) => s.type === "warmup").length, 2);
  }
});

test("las superseries solo juntan lo que la persona juntó", () => {
  const list = [day(2, [lift("b", four(), 0), lift("f", [set(40, 12)], 0)]), ...before(5, () => [lift("b", four()), lift("f", [set(40, 12)]), lift("t", [set(25, 12)], 0)])];
  assert.deepEqual(next(list)!.exercises.map((e) => e.superset_id), [0, 0, null]);
  assert.deepEqual(next(list, "busy")!.exercises.map((e) => e.superset_id), [null, null, null]);
});

test("correr también es más suave al volver", () => {
  const run = (): Exercise[] => [{ title: "Running", exercise_template_id: "r", sets: [{ type: "normal", weight_kg: null, reps: null, distance_meters: 10_000, duration_seconds: 3600 }] }];
  const [e] = easy(before(24, run), 20);
  assert.deepEqual([e.sets[0].distance_meters, e.sets[0].duration_seconds], [8000, 2880]);
});

test("con miles de historiales al azar nunca sale una barbaridad", () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)];
  const gear = ["Bench Press (Barbell)", "Bicep Curl (Dumbbell)", "Lat Pulldown (Cable)", "Push Up", "Chest Press (Machine)"];
  for (let n = 0; n < 3000; n++) {
    const unit = pick<Unit>(["kg", "lb"]);
    const moves = Array.from({ length: 1 + Math.floor(rnd() * 5) }, (_, i) => ({ id: `e${i}`, title: pick(gear), kg: pick([0, 2, 7.5, 12, 20, 42.5, 61.23, 80, 140]), reps: 3 + Math.floor(rnd() * 12), sets: 1 + Math.floor(rnd() * 5), ss: pick([null, null, 0, 1]) }));
    let ago = Math.floor(rnd() * 40);
    const list = Array.from({ length: 2 + Math.floor(rnd() * 25) }, () => {
      const w = day(ago, moves.filter(() => rnd() > 0.15).map((m) => lift(m.id, Array.from({ length: Math.max(1, m.sets - (rnd() < 0.2 ? 2 : 0)) }, (_, k) => set(m.kg === 0 ? null : Math.round(m.kg * (1 - k * pick([0, 0, 0.05])) * 100) / 100, Math.max(1, m.reps - Math.floor(rnd() * 3)), rnd() < 0.1 ? "warmup" : "normal")), m.ss, m.title)));
      ago += pick([1, 2, 3, 3, 4, 20]);
      return w;
    }).filter((w) => w.exercises.length > 0);
    if (list.length === 0 || recentDistinct(list).length === 0) continue;
    const most = (id: string) => Math.max(0, ...list.flatMap((w) => w.exercises).filter((e) => e.exercise_template_id === id).flatMap((e) => e.sets).map((s) => s.weight_kg ?? 0));
    const many = (id: string) => Math.max(...list.map((w) => w.exercises.filter((e) => e.exercise_template_id === id).flatMap((e) => e.sets).length));
    const plans = [["fácil", easy(list, pick([5, 15, 20, 30]), unit)] as const, ...(["keep", "build", "busy"] as const).map((m) => [m, next(list, m, unit)?.exercises ?? []] as const)];
    for (const [name, plan] of plans) {
      const where = `${n} ${name} ${unit}`;
      for (const e of plan) {
        const top = most(e.exercise_template_id);
        assert.ok(e.sets.length >= 1 && e.sets.length <= Math.max(1, many(e.exercise_template_id)), `${where}: series`);
        for (const s of e.sets) {
          assert.ok(s.weight_kg === null || (Number.isFinite(s.weight_kg) && s.weight_kg >= 0), `${where}: peso ${s.weight_kg}`);
          assert.ok(s.reps === null || (Number.isInteger(s.reps) && s.reps >= 1 && s.reps <= 30), `${where}: reps ${s.reps}`);
          // La fácil nunca pesa más que lo que ya ha hecho; la próxima, como mucho un escalón más.
          assert.ok((s.weight_kg ?? 0) <= (name === "fácil" ? top : Math.max(top * 1.15, top + 5)) + 0.01, `${where}: ${s.weight_kg} con ${top}`);
        }
      }
      for (const e of plan) if (e.superset_id !== null) assert.ok(plan.filter((x) => x.superset_id === e.superset_id).length > 1, `${where}: superserie`);
      if (name === "fácil") assert.ok(plan.length > 0, `${where}: vacía`);
    }
  }
});

test("se vuelve con el último entreno de verdad, no con un rato de core o de cardio", () => {
  const list = [day(6, [lift("plank", [set(null, null)], null, "Plank")]), day(8, [lift("run", [set(null, null)], null, "Running")]), ...usual];
  const kinds = { w6: "core", w8: "mixed", ...Object.fromEntries(usual.map((w) => [w.id, "push"])) };
  assert.equal(forReturn(list, kinds)[0].id, "w9");
  // Quien solo corre, vuelve corriendo.
  assert.equal(forReturn(list.slice(0, 2), kinds)[0].id, "w6");
});
