import assert from "node:assert/strict";
import { test } from "node:test";
import { freshFor, KNOWN, type Fresh } from "./fresh";
import type { HevyWorkout } from "./hevy";
import type { Kind } from "./muscles";
import { planNext, tipFor, whoseTurn, type Mode } from "./next";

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

test("primero suben las repeticiones, y un mal día no baja nada", () => {
  const list = [
    w(1, "legs", { squat: [90, [8, 8]], bench: [80, [6, 5]], curl: [14, [10, 10]], row: [60, [8, 8]], assisted: [30, [8, 8]] }),
    w(5, "legs", { squat: [90, [8, 7]], bench: [80, [8, 8]], curl: [14, [10, 10]], row: [55, [8, 8]], assisted: [30, [8, 8]] }),
  ];
  const p = plan(list, "legs", "build", ["assisted"]);
  assert.deepEqual(["squat", "bench", "curl", "row", "assisted"].map((n) => one(p, n)), [[90, "more"], [80, "repeat"], [14, "more"], [60, "more"], [30, "more"]]);
  // Sin prisa hacen falta dos veces iguales: la sentadilla acaba de mejorar y el remo, de subir de peso.
  assert.deepEqual(["squat", "bench", "curl", "row"].map((n) => one(plan(list, "legs", "keep"), n)), [[90, null], [80, "repeat"], [14, "more"], [60, null]]);
});

test("lo que lleva mucho sin hacerse vuelve con menos peso", () => {
  const old = (ago: number) => one(plan([w(ago, "legs", { squat: [100, [8, 8]] }), w(ago + 3, "legs", { squat: [100, [8, 8]] })], "legs"), "squat");
  assert.deepEqual([old(13), old(15), old(30)], [[100, "more"], [90, "rusty"], [80, "rusty"]]);
});

test("con poco tiempo, tres ejercicios y menos series", () => {
  const lifts: Lifts = Object.fromEntries(["a", "b", "c", "d"].map((n) => [n, [50, [8, 8, 8, 8]]]));
  const p = plan([w(3, "push", lifts, 80), w(6, "push", lifts, 80)], "push", "busy");
  assert.deepEqual([p.exercises.length, p.exercises[0].sets.length, p.minutes], [3, 2, 30]);
});

test("solo baja lo que costó dos veces seguidas", () => {
  const bench = (...reps: number[]) => one(plan(reps.map((r, i) => w(1 + i * 4, "push", { bench: [80, [r, r]] })), "push"), "bench");
  assert.deepEqual(bench(5, 5, 8), [75, "tough"]);
  assert.deepEqual(bench(5, 8, 8), [80, "repeat"]);
  assert.deepEqual(bench(8, 5, 8), [80, "more"], "si ya se recuperó, sigue adelante");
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
const tip = (list: HevyWorkout[], mode: Mode = "keep", fresh: Fresh = {}) => tipFor({ workouts: list, kinds, assisted: [], worked, fresh }, "legs", mode, "kg", now);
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
  assert.equal(tip([w(2, "legs", quads), w(9, "legs", quads)]), null, "no los conoce, y Hevy no tiene ninguno nuevo que darle");
  assert.equal(tip([w(20, "legs", quads), w(27, "legs", { ...quads, legcurl: [40, three] })]), null, "primero hay que volver");
});

test("si no tiene ningún ejercicio de ese músculo, propone uno nuevo sin inventarse el peso", () => {
  const quads: Lifts = { squat: [90, three] };
  const list = [w(2, "legs", quads), w(9, "legs", quads)];
  const fresh = { Hamstrings: { id: "11A123F3", title: "Seated Leg Curl (Machine)" } };
  const t = tip(list, "build", fresh)!;
  assert.deepEqual([t.exercise.title, t.muscle, t.exercise.change], ["Seated Leg Curl (Machine)", "Hamstrings", "new"]);
  assert.deepEqual(t.exercise.sets, [1, 2, 3].map(() => ({ type: "normal", weight_kg: null, reps: 10, distance_meters: null, duration_seconds: null })));
  assert.equal(planNext({ workouts: list, kinds, assisted: [] }, "legs", "build", "kg", now, t)!.exercises.at(-1)!.exercise_template_id, "11A123F3");
  assert.equal(tip(list, "busy", fresh), null);
  assert.equal(tip([w(20, "legs", quads), w(27, "legs", quads)], "build", fresh), null, "primero hay que volver");
  // Conoce el curl femoral: se le propone ese, no el nuevo.
  assert.equal(tip([...list, w(60, "legs", { ...quads, legcurl: [40, three] })], "build", fresh)!.exercise.title, "legcurl");
});

test("los nuevos salen de Hevy, del músculo que falta y con lo que ya usa", () => {
  const raw: Record<string, string> = { Hamstrings: "hamstrings", Glutes: "glutes", Quads: "quadriceps", Calves: "calves" };
  const catalog = Object.entries(raw).flatMap(([m, g]) => KNOWN[m].map(([id, title]) => ({ id, title, primary_muscle_group: g, secondary_muscle_groups: [] })));
  const mine = { id: "squat", primary_muscle_group: "quadriceps", secondary_muscle_groups: ["glutes"] };
  const go = (title: string, templates = catalog) => { const x = w(2, "legs", { squat: [90, three] }); x.exercises[0].title = title; return freshFor([x], [mine, ...templates]); };
  assert.deepEqual(Object.values(go("Hack Squat (Machine)")).map((e) => e.title), ["Seated Leg Curl (Machine)", "Hip Thrust (Machine)", "Standing Calf Raise"], "de cuádriceps ya tiene, y de pecho Hevy no dio ninguno");
  assert.equal(go("Sentadilla (mancuerna)").Hamstrings.title, "Romanian Deadlift (Dumbbell)");
  assert.equal(go("Sentadilla (barra)").Glutes.title, "Hip Thrust (Barbell)");
  assert.equal(go("Squat", catalog.filter((t) => t.id !== "11A123F3")).Hamstrings.title, "Lying Leg Curl (Machine)", "si Hevy lo quita, el siguiente");
  assert.deepEqual(go("Squat", []), {});
});

/** Las repeticiones y los pesos que se piden, si la persona hace siempre lo que se le propone. */
function follow(start: [number, number[]], mode: Mode, times: number) {
  let list = [w(times * 4 + 4, "push", { bench: start })];
  const seen: string[] = [];
  for (let i = times; i > 0; i--) {
    const e = planNext({ workouts: list, kinds, assisted: [] }, "push", mode, "kg", now - i * 4 * 86_400_000)!.exercises[0];
    const reps = e.sets.map((x) => x.reps!);
    seen.push(`${e.sets[0].weight_kg}x${reps.join("/")}`);
    list = [w(i * 4, "push", { bench: [e.sets[0].weight_kg!, reps] }), ...list];
  }
  return seen;
}

test("siguiendo la propuesta se sube de repeticiones y después de peso", () => {
  assert.deepEqual(follow([80, [8, 8, 7]], "build", 7), ["80x8/8/8", "80x9/9/9", "82.5x7/7/7", "82.5x8/8/8", "82.5x9/9/9", "85x7/7/7", "85x8/8/8"]);
  assert.deepEqual(follow([80, [8, 8]], "keep", 6), ["80x8/8", "80x9/9", "80x9/9", "80x10/10", "80x10/10", "82.5x8/8"]);
  const heavy = follow([100, [5, 5]], "build", 12);
  assert.ok(Number(heavy.at(-1)!.split("x")[0]) <= 115, "no se dispara");
});

test("con más peso se vuelve a las repeticiones del principio, y si costó, a las de antes", () => {
  const list = [w(1, "push", { bench: [80, [10, 10]] }), w(5, "push", { bench: [80, [9, 9]] }), w(9, "push", { bench: [80, [8, 8]] })];
  const e = plan(list, "push").exercises[0];
  assert.deepEqual([e.change, e.sets.map((x) => [x.weight_kg, x.reps])], ["ready", [[82.5, 8], [82.5, 8]]]);
  const hard = plan([5, 5, 8].map((n, i) => w(1 + i * 4, "push", { bench: [80, [n, n]] })), "push").exercises[0];
  assert.deepEqual(hard.sets.map((x) => [x.weight_kg, x.reps]), [[75, 8], [75, 8]]);
});

test("sin peso solo suben las repeticiones, hasta veinte", () => {
  const pullup = (n: number) => plan([w(1, "pull", { pullup: [0, [n, n]] }), w(5, "pull", { pullup: [0, [n, n]] })], "pull").exercises[0];
  assert.deepEqual([pullup(8).sets[0].reps, pullup(8).change, pullup(20).change], [9, "more", null]);
});

test("avisa de lo que lleva semanas sin subir y propone una semana suave", () => {
  const weeks = (n: number, reps = (_: number) => 8) => Array.from({ length: n }, (_, i) => w(2 + i * 7, "push", { bench: [80, [reps(i), reps(i)]], dip: [20 - i, [8]] }));
  const p = plan(weeks(6), "push");
  assert.deepEqual(p.stuck, { id: "bench", title: "bench", weeks: 5, kg: 70, reps: 10 });
  const soft = planNext({ workouts: weeks(6), kinds, assisted: [] }, "push", "build", "kg", now, null, true)!.exercises[0];
  assert.deepEqual([soft.change, soft.sets.map((x) => [x.weight_kg, x.reps])], ["reset", [[70, 10], [70, 10]]]);
  assert.equal(plan(weeks(4), "push").stuck, null, "tres semanas aún no es atasco");
  assert.equal(plan(weeks(6, (i) => (i < 2 ? 9 : 8)), "push").stuck, null, "acaba de mejorar");
  assert.equal(plan(weeks(6), "push", "busy").stuck, null);
  assert.equal(plan(weeks(6), "push", "build", ["bench"]).stuck, null, "en los asistidos el peso es ayuda");
});

test("al volver de un parón se recupera lo de antes en unas sesiones, no desde cero", () => {
  const usual = (from: number) => [0, 4, 8, 12].map((d) => w(from + d, "push", { bench: [80, [8, 8, 8]] }));
  const easy: [number, number[]] = [65, [8, 8]];
  const get = (list: HevyWorkout[], mode: Mode = "keep") => { const p = plan(list, "push", mode); return [p.exercises[0].change, p.exercises[0].sets.map((s) => `${s.weight_kg}x${s.reps}`).join(" "), p.back && `${p.back.step}/${p.back.of}`]; };
  assert.deepEqual(get([w(1, "push", { bench: easy }), ...usual(25)]), ["back", "72.5x8 72.5x8 72.5x8", "2/3"]);
  assert.deepEqual(get([w(1, "push", { bench: [72.5, [8, 8, 8]] }), w(4, "push", { bench: easy }), ...usual(28)]), ["back", "80x8 80x8 80x8", "3/3"]);
  assert.equal(get([w(1, "push", { bench: [80, [8, 8, 8]] }), w(4, "push", { bench: [72.5, [8, 8, 8]] }), w(7, "push", { bench: easy }), ...usual(31)])[2], null, "ya está donde estaba");
  // Seis días fuera y la sesión fácil: la siguiente ya es la de siempre.
  assert.deepEqual(get([w(1, "push", { bench: [75, [8, 8]] }), ...usual(7)]), ["back", "80x8 80x8 80x8", "2/2"]);
  assert.equal(get([w(1, "push", { bench: [65, [4, 4]] }), ...usual(25)])[0] === "back", false, "si costó, no se sube");
  assert.equal(get([w(1, "push", { bench: easy }), ...usual(75)])[2], "2/4", "dos meses fuera: más despacio");
  assert.equal(get(usual(1))[2], null);
  assert.equal(get([w(1, "push", { bench: [70, [8, 8, 8]] }), ...usual(5)])[2], null, "bajar el peso sin haber parado no es volver");
});

test("volviendo con pesos pequeños no se queda atascado en el mismo", () => {
  let list = [w(60, "push", { "Lateral Raise (Dumbbell)": [10, [8, 8]] }), ...[88, 92, 96].map((d) => w(d, "push", { "Lateral Raise (Dumbbell)": [12, [8, 8, 8]] }))];
  for (const [kg, change] of [[12, "back"], [12, null]] as const) {
    const at = Date.parse(list[0].start_time) + 4 * 86_400_000;
    const e = planNext({ workouts: list, kinds, assisted: [] }, "push", "keep", "kg", at)!.exercises[0];
    assert.deepEqual([e.sets[0].weight_kg, e.sets.length, e.change], [kg, 3, change]);
    list = [w(Math.round((now - at) / 86_400_000), "push", { "Lateral Raise (Dumbbell)": [e.sets[0].weight_kg!, e.sets.map((s) => s.reps!)] }), ...list];
  }
});

test("un máximo o un cero de más al apuntar no cambian lo que toca", () => {
  const usual = [w(5, "push", { bench: [80, [8, 8, 8]] }), w(9, "push", { bench: [80, [8, 8, 8]] })];
  const max = w(2, "push", { bench: [80, [8, 8]] });
  max.exercises[0].sets.unshift({ type: "normal", weight_kg: 100, reps: 1 });
  for (const odd of [max, w(2, "push", { bench: [800, [8, 8, 8]] }), w(2, "push", { bench: [8, [8, 8, 8]] })])
    assert.deepEqual(plan([odd, ...usual], "push").exercises[0].sets.map((s) => [s.weight_kg, s.reps]), [[80, 9], [80, 9], [80, 9]]);
  // Quien siempre entrena a una repetición sigue con lo suyo.
  assert.equal(plan([2, 5, 9].map((d) => w(d, "push", { bench: [100, [1]] })), "push").exercises[0].sets[0].weight_kg, 100);
});

test("si el siguiente peso está lejos, antes hacen falta más repeticiones", () => {
  const curl = (reps: number) => plan([w(1, "pull", { "Curl (Dumbbell)": [10, [reps, reps]] }), w(5, "pull", { "Curl (Dumbbell)": [10, [8, 8]] })], "pull").exercises[0];
  assert.deepEqual([curl(12).change, curl(12).sets[0].reps, curl(14).change, curl(14).sets[0].weight_kg], ["more", 13, "ready", 12]);
});

test("después de meses fuera también hay próxima sesión, y el parón no cuenta como atasco", () => {
  const old = [100, 104, 108, 112].map((d) => w(d, "push", { bench: [80, [8, 8]] }));
  assert.equal(whoseTurn(old, kinds, now)!.groups[0].group, "push");
  assert.deepEqual(plan(old, "push").exercises[0].change, "rusty");
  const again = [1, 4, 8, 11].map((d) => w(d, "push", { bench: [80, [8, 8]] }));
  assert.equal(plan([...again, ...old], "push").stuck, null);
});
