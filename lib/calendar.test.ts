import assert from "node:assert/strict";
import { test } from "node:test";
import { dayKey, gapDays, monthGrid, monthsBetween } from "./calendar";

test("las semanas empiezan en lunes y cubren el mes entero", () => {
  const weeks = monthGrid("2026-12");
  assert.equal(weeks.length, 5);
  assert.equal(weeks[0][0].key, "2026-11-30");
  assert.equal(weeks[4][6].key, "2027-01-03");
  assert.equal(weeks.flat().filter((d) => d.inMonth).length, 31);
});

test("no repite ni salta días con el cambio de hora", () => {
  const keys = ["2026-03", "2026-10"].flatMap((m) => monthGrid(m).flat().map((d) => d.key));
  assert.equal(new Set(keys).size, keys.length);
});

test("recorre los meses hacia atrás cruzando el año", () => {
  assert.deepEqual(monthsBetween(new Date(2026, 10, 30), new Date(2027, 0, 5)), ["2027-01", "2026-12", "2026-11"]);
});

test("marca un parón solo desde el día del aviso hasta la vuelta", () => {
  assert.deepEqual(gapDays(new Date(2026, 11, 1, 20), new Date(2026, 11, 8, 9), 5), ["2026-12-06", "2026-12-07"]);
  assert.equal(dayKey(new Date(2026, 0, 5)), "2026-01-05");
});
