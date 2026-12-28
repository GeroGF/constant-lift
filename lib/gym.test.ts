import assert from "node:assert/strict";
import { test } from "node:test";
import { LB, learnGym, type Unit } from "./gym";
import type { HevyWorkout } from "./hevy";

const lift = (title: string, ...kg: number[]) => ({ title, exercise_template_id: title, sets: kg.map((weight_kg) => ({ type: "normal", weight_kg, reps: 8 })) });
const gym = (unit: Unit, ...exercises: ReturnType<typeof lift>[]) => learnGym([{ id: "a", title: "", start_time: "", end_time: "", exercises }] as HevyWorkout[], unit);
const [bar, bell, press, dip] = [lift("Bench Press (Barbell)"), lift("Press de hombros (mancuerna)"), lift("Leg Press (Machine)"), lift("Dip")];

test("sin datos, los saltos normales de cada cosa", () => {
  const g = gym("kg");
  assert.deepEqual([g.up(bar, 80), g.up(bell, 22), g.up(bell, 22.5), g.up(bell, 8), g.up(press, 45), g.up(press, 15), g.up(dip, 14)], [82.5, 24, 25, 9, 50, 17.5, 15]);
  assert.deepEqual([g.down(bell, 22, 15), g.down(bell, 22, 5), g.down(press, 45, 10), g.down(bar, 80, 20), g.down(bar, 80, 10), g.down(bar, 80, 10, true)], [18, 20, 40, 62.5, 70, 72.5]);
  assert.equal(g.down(bar, 80, 0), 80);
});

test("aprende los saltos de los pesos que ya se han usado", () => {
  assert.equal(gym("kg", lift("Curl (Dumbbell)", 17.5, 20, 22.5)).up(bell, 20), 22.5, "las mancuernas son las mismas para todo");
  assert.equal(gym("kg", lift("Leg Press (Machine)", 100, 110, 120)).up(press, 120), 130, "placas de 10");
  assert.equal(gym("kg", lift("Leg Press (Machine)", 45, 47.5)).up(press, 45), 47.5, "ese peso ya lo usó");
  assert.equal(gym("kg", lift("Bench Press (Barbell)", 60, 70, 80)).up(bar, 80), 82.5, "saltarse pesos no es que no los haya");
  assert.equal(gym("kg", lift("Bench Press (Barbell)", 57.5, 58.75, 60, 61.25)).up(bar, 60), 61.25, "discos pequeños");
});

test("en libras también", () => {
  const g = gym("lb");
  const lb = (n: number) => Math.round((n / LB) * 10) / 10;
  assert.deepEqual([g.up(bar, 100 * LB), g.up(bell, 50 * LB), g.up(press, 100 * LB), g.down(bar, 225 * LB, 20), g.down(press, 100 * LB, 10)].map(lb), [105, 55, 110, 180, 90]);
});

test("nunca baja a más, ni una barra a menos de lo que pesa vacía", () => {
  for (const unit of ["kg", "lb"] as const) for (const e of [bar, bell, press, dip]) for (let kg = 0.5; kg < 200; kg += 0.5) {
    const less = gym(unit).down(e, kg, 10);
    assert.ok(less <= kg && less > 0, `${e.title} ${kg} ${less}`);
  }
  assert.equal(gym("kg").down(bar, 22.5, 30), 20);
});
