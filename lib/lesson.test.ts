import assert from "node:assert/strict";
import { test } from "node:test";
import { demoData } from "./demo";
import { forecast } from "./forecast";
import type { HevyWorkout } from "./hevy";
import { learnedCut, lessonFor, lessons } from "./lesson";
import { buildView } from "./view";

const DAY = 86_400_000;
const NOW = new Date(2026, 11, 30, 20).getTime();
const workout = (ago: number, kg: number, ids = ["bench", "row"]): HevyWorkout => ({
  id: `w${ago}`, title: "x", start_time: new Date(NOW - ago * DAY).toISOString(), end_time: new Date(NOW - ago * DAY + 3_600_000).toISOString(),
  exercises: ids.map((id) => ({ title: id, exercise_template_id: id, superset_id: null, sets: [{ type: "normal", weight_kg: kg, reps: 8 }] })),
}) as unknown as HevyWorkout;
/** Cada dos días, con un parón de 20 días y los pesos de la vuelta que se digan. */
const withBreak = (back: number[]) => [
  ...Array.from({ length: 12 }, (_, i) => workout(i * 2, back[11 - i] ?? 100)),
  ...Array.from({ length: 20 }, (_, i) => workout(22 + 20 + i * 2, 100)),
];

test("aprende con cuánta fuerza volvió y cuánto tardó", () => {
  assert.deepEqual(lessons(withBreak([80, 90, 100]), []), [{ days: 20, share: 0.8, back: 4 }]);
});

test("volver fuerte sube cinco puntos como mucho y volver flojo baja diez", () => {
  assert.equal(learnedCut([], 24), 20);
  assert.equal(learnedCut(lessons(withBreak([100]), []), 24), 15);
  assert.equal(learnedCut(lessons(withBreak([50, 60, 70, 80, 90]), []), 24), 30);
  assert.equal(learnedCut(lessons(withBreak([80, 90]), []), 24), 20);
  for (let share = 0.2; share <= 1; share += 0.05) for (let d = 1; d < 120; d++) {
    const cut = learnedCut([{ days: 7, share, back: null }, { days: 20, share: 1.2 - share, back: null }], d);
    assert.ok(cut >= 5 && cut <= 30 && cut % 5 === 0, `${share} ${d} ${cut}`);
    assert.ok(cut >= learnedCut([{ days: 7, share, back: null }, { days: 20, share: 1.2 - share, back: null }], d - 1), `baja a los ${d}`);
  }
});

test("solo cuenta un parón parecido, y los ejercicios asistidos no", () => {
  const list = lessons(withBreak([80]), []);
  assert.equal(lessonFor(list, 9), null);
  assert.equal(lessonFor(list, 41), null);
  assert.equal(lessonFor(list, 40)?.days, 20);
  assert.deepEqual(lessons(withBreak([80]), ["bench"]), []);
});

test("si no recuperó, no dice cuándo", () => {
  assert.equal(lessons(withBreak(Array(12).fill(80)), [])[0].back, null);
});

test("la demo enseña un parón parecido", () => {
  for (const m of [6, 12, 24] as const) {
    const { workouts } = demoData("es", m, NOW);
    const found = lessonFor(lessons(workouts, []), m);
    assert.ok(found, String(m));
    if (m === 24) assert.ok(found.days === 20 && found.share < 0.95 && found.back! > 0 && learnedCut(lessons(workouts, []), 24) === 15, JSON.stringify(found));
  }
});

const kindsOf = (moment: 0 | 6) => {
  const { workouts, templates } = demoData("es", moment, NOW);
  return { workouts, kinds: buildView(workouts, templates, NOW)!.kinds };
};
const options = { now: NOW, goal: 4, gap: 2, busy: () => false };

test("pinta sus días de siempre, en su orden", () => {
  const { workouts, kinds } = kindsOf(0);
  // Hoy es miércoles 30 y suele ir martes, miércoles, sábado y domingo.
  assert.deepEqual([...forecast(workouts, kinds, options)], [["2027-01-02", "push"], ["2027-01-03", "pull"], ["2027-01-05", "legs"], ["2027-01-06", "push"]]);
});

test("salta los días explicados y respeta una semana con poco tiempo", () => {
  const { workouts, kinds } = kindsOf(0);
  const free = forecast(workouts, kinds, { ...options, busy: (k) => k === "2027-01-02" });
  assert.deepEqual([...free], [["2027-01-03", "push"], ["2027-01-05", "pull"], ["2027-01-06", "legs"]]);
  assert.deepEqual([...forecast(workouts, kinds, { ...options, most: () => 1 }).keys()], ["2027-01-05"]);
  assert.equal(forecast(workouts, kinds, { ...options, goal: 0 }).size, 0);
});

test("sin días fijos solo enseña el siguiente", () => {
  const { kinds } = kindsOf(0);
  const loose = kindsOf(0).workouts.map((w, i) => ({ ...w, start_time: new Date(NOW - i * 3 * DAY).toISOString() }));
  assert.deepEqual([...forecast(loose, kinds, { ...options, goal: 2, gap: 3 }).keys()], ["2027-01-02"]);
});
