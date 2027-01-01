import assert from "node:assert/strict";
import { test } from "node:test";
import { freshFor, KNOWN } from "./fresh";
import { another, build, NO_EDITS, readEdits, type Edits } from "./builder";
import { balanceOf } from "./balance";
import { adviceFor, exerciseFor, missingPart, muscleOf, starterFor } from "./gaps";
import type { HevyWorkout } from "./hevy";
import { musclesWorked, sortWorkouts } from "./muscles";
import { planNext, whoseTurn, type Group, type Mode } from "./next";

const now = Date.parse("2027-01-01T18:00:00Z");
const DAY = 86_400_000;
const MOVES: Record<string, [title: string, muscle: string, also: string[], kg: number]> = {
  bench: ["Bench Press (Barbell)", "chest", ["triceps", "shoulders"], 80], dumb: ["Bench Press (Dumbbell)", "chest", ["triceps"], 30], fly: ["Chest Fly (Machine)", "chest", [], 40],
  ohp: ["Overhead Press (Barbell)", "shoulders", ["triceps"], 45], lat: ["Lateral Raise (Dumbbell)", "shoulders", [], 10], tri: ["Triceps Pushdown", "triceps", [], 25], dips: ["Triceps Dip", "triceps", ["chest"], 10],
  row: ["Bent Over Row (Barbell)", "upper_back", ["biceps"], 70], pd: ["Lat Pulldown (Cable)", "lats", ["biceps"], 60], curl: ["Bicep Curl (Dumbbell)", "biceps", [], 14],
  squat: ["Squat (Barbell)", "quadriceps", ["glutes"], 100], lc: ["Lying Leg Curl (Machine)", "hamstrings", [], 45], calf: ["Standing Calf Raise", "calves", [], 60], plank: ["Plank", "abdominals", [], 0], crunch: ["Crunch", "abdominals", [], 0],
};
const HEVY: Record<string, string> = { Chest: "chest", Shoulders: "shoulders", Triceps: "triceps", Back: "lats", Biceps: "biceps", Quads: "quadriceps", Hamstrings: "hamstrings", Glutes: "glutes", Calves: "calves", Core: "abdominals" };
const templates = [
  ...Object.entries(MOVES).map(([id, [title, primary_muscle_group, secondary_muscle_groups]]) => ({ id, title, primary_muscle_group, secondary_muscle_groups })),
  ...Object.entries(KNOWN).flatMap(([m, list]) => list.map(([id, title, , type]) => ({ id, title, type, primary_muscle_group: HEVY[m], secondary_muscle_groups: [] as string[] }))),
];
/** Un entreno cada dos días; `day` dice qué hizo en cada uno, del más nuevo al más antiguo. */
function person(day: (i: number) => string[], { n = 36, reps = (i: number) => 8 + (i % 3), off = 1 } = {}) {
  const workouts: HevyWorkout[] = Array.from({ length: n }, (_, i) => {
    const start = now - (i * 2 + off) * DAY;
    return { id: `w${i}`, title: "x", start_time: new Date(start).toISOString(), end_time: new Date(start + 3_600_000).toISOString(),
      exercises: day(i).map((id) => ({ title: MOVES[id][0], exercise_template_id: id, superset_id: null, sets: [1, 2, 3].map(() => ({ type: "normal", weight_kg: MOVES[id][3] || null, reps: reps(i) })) })) };
  });
  return { workouts, kinds: sortWorkouts(workouts, templates).kinds, assisted: [] as string[], worked: musclesWorked(workouts, templates), fresh: freshFor(workouts, templates) };
}
const names = (p: { exercises: { exercise_template_id: string }[] } | null) => p?.exercises.map((e) => e.exercise_template_id);
const next = (d: ReturnType<typeof person>, group: Group, soft = false) => planNext(d, group, "keep", "kg", now, soft);
const PULL = ["row", "pd", "curl"];
const PUSH = ["bench", "ohp", "tri"];

test("quien alterna accesorios recibe el que lleva más tiempo sin hacer", () => {
  const d = person((i) => (i % 2 ? PULL : ["bench", "ohp", ["fly", "lat", "tri", "dips"][(i / 2) % 4]]));
  const plan = next(d, "push")!;
  // Hizo aperturas, antes laterales, tríceps y fondos: le tocan los fondos, y sin bajarle el peso.
  assert.deepEqual(names(plan), ["bench", "ohp", "dips"]);
  assert.equal(plan.exercises[2].instead, MOVES.fly[0]);
  assert.equal(plan.exercises[2].sets[0].weight_kg, 10);
  assert.ok(!["rusty", "back"].includes(plan.exercises[2].change ?? ""));
});

test("lo que se cambió para siempre no vuelve solo", () => {
  const d = person((i) => (i % 2 ? PULL : ["bench", "ohp", i < 6 ? "fly" : "lat"]));
  assert.deepEqual(names(next(d, "push")), ["bench", "ohp", "fly"]);
});

const advice = (d: ReturnType<typeof person>, group: Group, mode: Mode = "keep", skip: string[] = []) => adviceFor(d, group, planNext(d, group, mode, "kg", now)!, mode, now, skip);

test("recuerda un ejercicio que dejó hace semanas, aunque ese músculo ya lo trabaje otro", () => {
  const many = ["bench", "ohp", "tri", "fly"];
  const d = person((i) => (i % 2 ? [...PULL, "crunch"] : [...many, ...(i * 2 > 35 ? ["lat"] : [])]));
  const t = advice(d, "push")!;
  assert.deepEqual([t.why, t.options, Math.floor(t.days! / 7)], ["dropped", ["lat"], 5]);
  const lat = exerciseFor(d, "lat", "keep", "kg", now)!;
  assert.ok(lat.sets[0].weight_kg! < 10, "tras cinco semanas, algo más ligero");
  assert.equal(advice(d, "push", "busy"), null, "con poco tiempo no se añade nada");
  // Hecho un par de veces no es suyo, y de hace medio año ya no se habla.
  assert.equal(advice(person((i) => (i % 2 ? [...PULL, "crunch"] : [...many, ...([20, 22].includes(i) ? ["lat"] : [])])), "push"), null);
  assert.equal(advice(person((i) => (i % 2 ? [...PULL, "crunch"] : [...many, ...(i * 2 > 130 ? ["lat"] : [])]), { n: 90 }), "push"), null);
});

test("el core es un músculo más: avisa si falta y se pone al final", () => {
  const d = person((i) => [PUSH, PULL, ["squat", "lc", "calf"]][i % 3]);
  const t = advice(d, "push")!;
  assert.deepEqual([t.muscle, t.why, t.urgent], ["Core", "never", true]);
  assert.equal(d.fresh.Core.find((c) => c.id === t.options[0])!.title, "Plank");
  const plank = exerciseFor(d, t.options[0], "keep", "kg", now)!;
  assert.deepEqual([plank.sets.length, plank.sets[0].duration_seconds, plank.sets[0].reps, plank.free], [3, 30, null, false]);
  const plan = build(d, "push", "keep", "kg", now, { ...NO_EDITS, add: [t.options[0], "fly"] })!;
  assert.equal(plan.exercises.at(-1)!.exercise_template_id, t.options[0], "lo añadido después va antes que el core");
  const before = build(d, "push", "keep", "kg", now)!.minutes;
  assert.equal(build(d, "push", "keep", "kg", now, { ...NO_EDITS, add: [t.options[0]] })!.minutes, before + 5, "tres planchas son cinco minutos");
  // Lo dejó: primero el suyo.
  const left = person((i) => [PUSH, PULL, ["squat", "lc", ...(i * 2 > 35 ? ["crunch"] : [])]][i % 3]);
  const again = advice(left, "push")!;
  assert.deepEqual([again.why, again.options[0], Math.floor(again.days! / 7)], ["gap", "crunch", 5]);
});

test("quien entrena el core en días sueltos tiene su botón, y no se lo ponen en los demás", () => {
  const d = person((i) => (i % 4 === 3 ? ["plank", "crunch"] : [PUSH, PULL, ["squat", "lc", "calf"]][i % 4]));
  assert.equal(d.kinds.w3, "core");
  const groups = whoseTurn(d.workouts, d.kinds, now)!.groups.map((g) => g.group);
  assert.ok(groups.includes("core"), groups.join());
  // Sin un orden fijo, el core no le quita el turno a los demás aunque lleve más días.
  const loose = person((i) => (i === 9 || i === 20 ? ["plank"] : i % 2 ? PULL : PUSH));
  assert.deepEqual(whoseTurn(loose.workouts, loose.kinds, now)!.groups.map((g) => g.group).at(-1), "core");
  assert.deepEqual(names(next(d, "core")), ["plank", "crunch"]);
  assert.notEqual(advice(d, "push")?.muscle, "Core");
  // Un día con algo más no es un día de core.
  assert.equal(person(() => ["bench", "plank", "crunch"]).kinds.w0, "push");
});

test("cuenta las series de cada semana, y media si el músculo solo ayuda", () => {
  const of = (d: ReturnType<typeof person>) => Object.fromEntries(balanceOf(d.workouts, d.worked, now).map((b) => [b.muscle, b]));
  const b = of(person((i) => [PUSH, PULL, ["squat", "lc"]][i % 3]));
  // Catorce entrenos en cuatro semanas: cinco de empuje, a tres series de banca cada uno.
  assert.equal(b.Chest.weekly, 15 / 4);
  assert.equal(b.Chest.level, "ok", "3,75 se enseña como 4");
  assert.equal(b.Triceps.weekly, (15 + 7.5 + 7.5) / 4);
  assert.deepEqual([b.Core.level, b.Core.days], ["none", null]);
  assert.deepEqual([b.Glutes.level, b.Glutes.weekly < 4], ["low", true]);
  // Dos semanas de historial se reparten entre dos, no entre cuatro.
  assert.ok(of(person(() => ["bench"], { n: 7 })).Chest.weekly > 10);
  // Lo hacía cada dos días y lleva doce sin él: no es poco en el mes, pero se está dejando.
  const late = of(person((i) => (i < 6 ? PULL : ["bench", "fly"])));
  assert.equal(late.Chest.level, "late");
});

test("lo primero es lo que más falta hace, y lo que no le interesa se salta", () => {
  // Cuerpo entero sin nada para el femoral: un músculo grande va antes que el core.
  const d = person(() => ["bench", "row", "squat"], { n: 20 });
  const first = advice(d, "full")!;
  assert.deepEqual([first.muscle, first.why], ["Hamstrings", "never"]);
  assert.equal(advice(d, "full", "keep", ["Hamstrings"])!.muscle, "Core");
  assert.equal(advice(d, "full", "keep", ["Hamstrings", "Core"])!.muscle, "Calves");
  // Quien empieza o vuelve de un parón tiene bastante con lo suyo.
  assert.equal(advice(person(() => ["bench", "row", "squat"], { n: 5 }), "full"), null);
  assert.equal(advice(person(() => ["bench", "row", "squat"], { off: 16 }), "full"), null);
});

test("no pide otro ejercicio para un músculo que esa sesión ya recupera", () => {
  const d = person((i) => (i < 21 ? (i % 2 ? PUSH : PULL) : [PUSH, PULL, ["squat", "lc", "calf"]][i % 3]));
  assert.equal(balanceOf(d.workouts, d.worked, now).find((b) => b.muscle === "Quads")!.level, "none");
  assert.deepEqual(names(next(d, "legs")), ["squat", "lc", "calf"]);
  assert.equal(advice(d, "legs")!.muscle, "Core");
});

test("cada ejercicio se puede cambiar por otro del mismo músculo, o quitar", () => {
  const d = person((i) => [["bench", "ohp", "tri"], PULL, ["squat", "lc", "calf"]][i % 3]);
  const go = (edits: Partial<Edits>) => build(d, "push", "keep", "kg", now, { ...NO_EDITS, ...edits })!;
  const whole = go({});
  // Dando toques se pasa por todos los de pecho y se vuelve al suyo, sin repetir ninguno.
  let swap: Record<string, string> = {};
  const seen: string[] = [];
  for (let to = another(d, whole, "bench", now)!; to !== "bench"; to = another(d, go({ swap }), "bench", now)!) {
    assert.ok(!seen.includes(to), `repite ${to}`);
    seen.push(to);
    swap = { bench: to };
    const e = go({ swap }).exercises[0];
    assert.deepEqual([e.exercise_template_id, e.from, e.swapped], [to, "bench", MOVES.bench[0]]);
    assert.equal(muscleOf(d, to), "Chest");
  }
  assert.ok(seen.length >= 4);
  // Uno añadido también se cambia sin quedarse dando vueltas entre dos.
  const added = [d.fresh.Core[0].id];
  for (let k = 0; k < d.fresh.Core.length - 1; k++) added.push(another(d, go({ add: [added.at(-1)!] }), added.at(-1)!, now)!);
  assert.equal(new Set(added).size, d.fresh.Core.length);
  const less = go({ drop: ["ohp"] });
  assert.deepEqual([names(less), less.dropped.map((x) => x.id)], [["bench", "tri"], ["ohp"]]);
  assert.ok(less.minutes < whole.minutes);
  assert.equal(go({ drop: ["bench", "ohp", "tri"] }).exercises.length, 0);
});

test("cambiar un ejercicio un día no mete los dos al siguiente", () => {
  const push = (first: (k: number) => string[]) => names(next(person((i) => (i % 2 ? PULL : [...first(i / 2), "ohp", "tri"])), "push"));
  // La máquina estaba ocupada: vuelve la suya, en su sitio, y dice qué hizo la otra vez.
  assert.deepEqual(push((k) => [k === 0 ? "dumb" : "bench"]), PUSH);
  assert.equal(next(person((i) => (i % 2 ? PULL : [i === 0 ? "dumb" : "bench", "ohp", "tri"])), "push")!.exercises[0].instead, MOVES.dumb[0]);
  assert.deepEqual(push((k) => [k === 0 || k === 5 ? "dumb" : "bench"]), PUSH, "aunque le pase de vez en cuando");
  // Dos seguidas es que ha cambiado de ejercicio.
  assert.deepEqual(push((k) => [k < 2 ? "dumb" : "bench"]), ["dumb", "ohp", "tri"]);
  // Si se la saltó, vuelve la primera y no al final.
  assert.deepEqual(push((k) => (k === 0 ? [] : ["bench"])), PUSH);
  // Y quien hace las dos siempre, sigue haciendo las dos.
  assert.deepEqual(push((k) => (k === 0 ? ["dumb"] : ["bench", "dumb"])), ["bench", "dumb", "ohp", "tri"]);
});

test("lo que llega del navegador se comprueba", () => {
  assert.deepEqual(readEdits({ add: ["a1"], drop: [], swap: { b: "c" }, soft: true, peso: 300 }), { add: ["a1"], drop: [], swap: { b: "c" }, soft: true });
  for (const bad of [null, "x", {}, { add: "a", drop: [], swap: {} }, { add: ["<b>"], drop: [], swap: {} }, { add: [], drop: [], swap: { a: 3 } }, { add: Array(20).fill("a"), drop: [], swap: {} }]) assert.equal(readEdits(bad), null);
  // Un código que no existe no rompe nada.
  const d = person((i) => (i % 2 ? PULL : PUSH));
  assert.deepEqual(names(build(d, "push", "keep", "kg", now, { add: ["nada"], drop: ["nada"], swap: { bench: "nada", nada: "fly" }, soft: false })), PUSH);
});

test("con miles de cambios al azar la sesión sigue teniendo sentido", () => {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const all = Object.keys(MOVES);
  for (let k = 0; k < 400; k++) {
    const days = Array.from({ length: 2 + Math.floor(rnd() * 3) }, () => Array.from({ length: 1 + Math.floor(rnd() * 5) }, () => all[Math.floor(rnd() * all.length)]).filter((id, i, l) => l.indexOf(id) === i));
    const d = person((i) => days[i % days.length], { n: 8 + Math.floor(rnd() * 30), off: Math.floor(rnd() * 20) });
    for (const { group } of whoseTurn(d.workouts, d.kinds, now)?.groups ?? []) {
      let edits = NO_EDITS;
      for (let step = 0; step < 6; step++) {
        const plan = build(d, group, "keep", "kg", now, edits)!;
        const list = names(plan)!;
        assert.equal(new Set(list).size, list.length, "ningún ejercicio repetido");
        assert.equal(new Set(plan.exercises.map((e) => e.from)).size, list.length);
        for (const e of plan.exercises) for (const s of e.sets) assert.ok((s.reps ?? 0) > 0 || (s.duration_seconds ?? 0) > 0, `${e.title} sin nada que hacer`);
        const tip = adviceFor(d, group, build(d, group, "keep", "kg", now)!, "keep", now);
        if (tip) assert.ok(tip.options.length > 0 && !tip.options.some((id) => names(build(d, group, "keep", "kg", now))!.includes(id)));
        const e = plan.exercises[Math.floor(rnd() * list.length)];
        const to = e && another(d, plan, e.from, now);
        const what = rnd();
        if (what < 0.3 && tip && !edits.add.length) edits = { ...edits, add: [tip.options[0]] };
        else if (what < 0.7 && e && to) edits = e.added ? { ...edits, add: [to] } : { ...edits, swap: { ...edits.swap, [e.from]: to } };
        else if (e && !e.added) edits = { ...edits, drop: [...edits.drop, e.from] };
      }
    }
  }
});

test("dice la parte que no entrena y prepara un día sencillo", () => {
  const d = person((i) => (i % 2 ? PULL : PUSH));
  const m = missingPart(d, "keep", now)!;
  assert.deepEqual([m.part, m.sets], ["legs", 0]);
  const day = starterFor(d, "legs", "kg", now)!;
  assert.deepEqual(day.exercises.map((e) => [e.change, e.sets.length, e.sets[0].weight_kg]), [["new", 3, null], ["new", 3, null], ["new", 3, null]]);
  assert.ok(day.starter && day.minutes >= 20);
  // Si alguna vez la entrenó, con lo que ya conoce y su peso de entonces, rebajado.
  const once = person((i) => (i > 50 ? ["squat", "lc"] : i % 2 ? PULL : PUSH), { n: 60 });
  const own = starterFor(once, "legs", "kg", now)!.exercises;
  assert.deepEqual(own.slice(0, 2).map((e) => e.exercise_template_id), ["squat", "lc"]);
  assert.ok(own[0].sets[0].weight_kg! <= 80);
  assert.equal(own[2].change, "new");
});

test("mucho pecho y poca espalda también es que falta algo; un reparto normal, no", () => {
  const m = missingPart(person((i) => (i % 2 ? ["bench", "fly", "ohp"] : i % 8 === 0 ? ["pd", "squat", "lc", "calf"] : ["squat", "lc", "calf"])), "keep", now)!;
  assert.equal(m.part, "pull");
  for (const ok of [
    person((i) => [PUSH, PULL, ["squat", "lc"]][i % 3]),
    person(() => ["bench", "row", "squat"]),
    person((i) => (i % 2 ? [...PUSH, ...PULL] : ["squat", "lc", "calf"])),
  ]) assert.equal(missingPart(ok, "keep", now), null);
});

test("no señala nada a quien empieza, a quien vuelve ni a quien va justo de tiempo", () => {
  const day = (i: number) => (i % 2 ? PULL : PUSH);
  assert.equal(missingPart(person(day, { n: 10 }), "keep", now), null, "tres semanas de historial");
  assert.equal(missingPart(person(day, { off: 16 }), "keep", now), null, "vuelve de un parón");
  assert.equal(missingPart(person(day), "busy", now), null);
});

test("el atascado se puede cambiar por otro del mismo músculo que ya hacía", () => {
  const d = person((i) => (i % 2 ? PULL : [...PUSH, ...(i > 24 ? ["dumb"] : [])]), { reps: () => 8 });
  const { stuck } = next(d, "push")!;
  assert.equal(stuck?.id, "bench");
  assert.equal(stuck?.swap?.exercise_template_id, "dumb");
  assert.ok(stuck!.swap!.sets[0].weight_kg! < 30);
  assert.deepEqual(names(build(d, "push", "keep", "kg", now, { ...NO_EDITS, swap: { bench: "dumb" } })), ["dumb", "ohp", "tri"]);
  assert.equal(next(d, "push", true)!.exercises[0].change, "reset");
  // Sin ninguno que dejara, no hay cambio que ofrecer.
  const none = person((i) => (i % 2 ? PULL : PUSH), { reps: () => 8 });
  assert.equal(next(none, "push")!.stuck?.swap, undefined);
});

test("en un día de espalda nuevo hay dos ejercicios de espalda, no uno", () => {
  const d = person((i) => (i % 2 ? PUSH : ["squat", "lc", "calf"]));
  assert.equal(missingPart(d, "keep", now)?.part, "pull");
  const titles = starterFor(d, "pull", "kg", now)!.exercises;
  assert.equal(titles.length, 3);
  assert.equal(new Set(names({ exercises: titles })).size, 3);
});
