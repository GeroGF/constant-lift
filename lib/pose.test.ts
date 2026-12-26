import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { BANDS } from "./band";
import { catImage, poseFor } from "./pose";

test("la postura sigue al último entreno", () => {
  assert.equal(poseFor("pull", false), "curl");
  assert.equal(poseFor("legs", false), "deadlift");
  assert.equal(poseFor("full", false), "double");
  assert.equal(poseFor("push", false), "press");
  assert.equal(poseFor("upper", false), "press");
  assert.equal(poseFor("mixed", false), "press");
  assert.equal(poseFor(undefined, false), "press");
});

test("con la semana cumplida, las dos mancuernas", () => {
  for (const kind of ["push", "pull", "legs", "mixed", undefined] as const) assert.equal(poseFor(kind, true), "double");
});

test("todas las cintas tienen todos los dibujos", () => {
  for (const look of [...BANDS, "sunrise"] as const) {
    for (const state of ["press", "curl", "deadlift", "double", "happy", "sad", "very-sad", "broken", "injured", "away"]) {
      assert.ok(existsSync(`public${catImage(state, look)}`), catImage(state, look));
    }
  }
});
