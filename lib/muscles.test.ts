import assert from "node:assert/strict";
import { test } from "node:test";
import type { ExerciseTemplate, HevyWorkout } from "./hevy";
import { sortWorkouts } from "./muscles";

const MUSCLES = ["chest", "shoulders", "triceps", "biceps", "lats", "quadriceps", "hamstrings", "abdominals", "cardio", "forearms", "abductors", "adductors", "lower_back", "full_body"];
const templates = MUSCLES.map((m) => ({ id: m, primary_muscle_group: m, secondary_muscle_groups: [] })) as ExerciseTemplate[];
/** Series de cada músculo, por ejemplo { chest: 4 }. */
const sort = (sets: Record<string, number>) => {
  const workout = { id: "w", exercises: Object.entries(sets).map(([id, n]) => ({ exercise_template_id: id, sets: Array.from({ length: n }, () => ({ type: "normal" })) })) };
  const { kinds, parts } = sortWorkouts([workout as unknown as HevyWorkout], templates);
  return [kinds.w, parts.w.join("+")];
};

test("cada forma de dividir los entrenos tiene su sitio", () => {
  assert.deepEqual(sort({ chest: 6, shoulders: 3, triceps: 3 }), ["push", "push"]);
  assert.deepEqual(sort({ lats: 8, biceps: 4 }), ["pull", "pull"]);
  assert.deepEqual(sort({ quadriceps: 6, hamstrings: 4 }), ["legs", "legs"]);
  assert.deepEqual(sort({ shoulders: 4, biceps: 4, triceps: 4 }), ["upper", "push+pull"], "hombro y brazo");
  assert.deepEqual(sort({ biceps: 5, triceps: 5 }), ["upper", "push+pull"], "solo brazo");
  assert.deepEqual(sort({ chest: 4, lats: 4, quadriceps: 4 }), ["full", "push+pull+legs"]);
  assert.deepEqual(sort({ quadriceps: 6, shoulders: 4 }), ["full", "push+legs"], "pierna y hombro");
});

test("un ejercicio suelto no cambia el tipo, y lo que no se sabe no se inventa", () => {
  assert.deepEqual(sort({ chest: 12, biceps: 2 }), ["push", "push"]);
  assert.deepEqual(sort({ chest: 6, lats: 6, quadriceps: 2 }), ["upper", "push+pull"]);
  assert.deepEqual(sort({ quadriceps: 8, abdominals: 6 }), ["legs", "legs"], "los abdominales no cuentan");
  assert.deepEqual(sort({ abdominals: 5, cardio: 1 }), ["core", ""], "un día solo de core");
  assert.deepEqual(sort({ abdominals: 1, cardio: 3 }), ["mixed", ""]);
  assert.deepEqual(sort({}), ["mixed", ""]);
});

test("todos los músculos de Hevy cuentan", () => {
  assert.deepEqual(sort({ quadriceps: 3, abductors: 4, adductors: 4 }), ["legs", "legs"]);
  assert.deepEqual(sort({ chest: 6, forearms: 3, lower_back: 3 }), ["upper", "push+pull"]);
  assert.deepEqual(sort({ full_body: 5 }), ["full", "push+pull+legs"]);
});
