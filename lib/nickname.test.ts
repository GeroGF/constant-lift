import assert from "node:assert/strict";
import { test } from "node:test";
import type { Week } from "./band";
import { MESSAGES } from "./i18n";
import type { Kind } from "./muscles";
import { BODIES, byRarity, findNickname, HABITS, nicknameId, pastNicknames, RARITIES, rarityOf, type Nickname } from "./nickname";

const NOW = new Date(2026, 11, 10, 12).getTime();
const at = (month: number, day: number, hour = 18, kind: Kind = "legs", minutes = 60) => {
  const start = new Date(2026, month, day, hour);
  return { start: start.toISOString(), end: new Date(+start + minutes * 60_000).toISOString(), kind };
};
const week = (monday: string, met: boolean, more: Partial<Week> = {}): Week => ({ monday, last: monday, met, excused: false, current: false, gold: false, ...more });
const NOVEMBER = ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23"];

test("el mote sale del mes anterior: rango, cuerpo y costumbre", () => {
  const n = findNickname([at(10, 3, 7), at(10, 5, 7), at(10, 7, 19, "push"), at(11, 1, 23, "pull"), at(11, 2, 23, "pull")], NOVEMBER.map((m, i) => week(m, i > 0)), NOW)!;
  assert.deepEqual(n, { month: "2026-11", soFar: false, rank: 3, met: 3, of: 4, body: "legs", habit: "early" });
  assert.equal(nicknameId(n), "2026-11");
});

test("las semanas justificadas no bajan el rango", () => {
  const history = [week(NOVEMBER[0], true), week(NOVEMBER[1], true), week(NOVEMBER[2], false, { excused: true, last: null }), week(NOVEMBER[3], true)];
  assert.equal(findNickname([at(10, 3)], history, NOW)!.rank, 4);
});

test("quien acaba de empezar tiene mote provisional, y quien vuelve usa su último mes", () => {
  const fresh = findNickname([at(11, 2)], [], NOW)!;
  assert.deepEqual([fresh.soFar, fresh.rank, nicknameId(fresh)], [true, 0, "2026-12+"]);
  assert.equal(findNickname([at(7, 2), at(7, 4)], [], NOW)!.month, "2026-08");
  assert.equal(findNickname([], [], NOW), null);
});

test("cada costumbre se reconoce, y sin costumbre no se inventa", () => {
  const habit = (...w: ReturnType<typeof at>[]) => findNickname(w, [], NOW)!.habit;
  assert.equal(habit(at(10, 3, 15)), "nap");
  assert.equal(habit(at(10, 3, 22)), "night");
  assert.equal(habit(at(10, 3, 18, "legs", 30)), "short");
  assert.equal(habit(at(10, 3, 18, "legs", 100)), "long");
  assert.equal(habit(at(10, 7)), "weekend");
  assert.equal(habit(at(10, 3)), null);
  assert.equal(habit(at(10, 3, 7), at(10, 4), at(10, 5)), null, "una vez de tres no es costumbre");
});

test("todas las combinaciones dan motes distintos, en todos los idiomas", () => {
  for (const [lang, { nick }] of Object.entries(MESSAGES)) {
    const all = [0, 1, 2, 3, 4].flatMap((r) => BODIES.flatMap((b) => [null, ...HABITS].map((h) => [nick.ranks[r], nick.bodies[b], h && nick.habits[h][0]].filter(Boolean).join(" "))));
    assert.equal(new Set(all).size, 175, lang);
    for (const name of all) assert.ok(name.length <= 48, `${lang}: ${name}`);
  }
});

test("la rareza va por lo difícil que es que salga, no por entrenar más", () => {
  const rarity = (rank: number, body: Nickname["body"], habit: Nickname["habit"]) => rarityOf({ rank: rank as Nickname["rank"], body, habit });
  assert.equal(rarity(3, "push", null), "common");
  assert.equal(rarity(0, "full", "nap"), "legendary", "un mes flojo también puede dar uno rarísimo");
  const all = [0, 1, 2, 3, 4].flatMap((r) => BODIES.flatMap((b) => [null, ...HABITS].map((h) => rarity(r, b, h))));
  for (const level of RARITIES) assert.ok(all.includes(level), level);
});

test("la colección lleva un mote por mes terminado con entrenos de sobra", () => {
  const four = (month: number, kind: Kind) => [3, 5, 10, 12].map((d) => at(month, d, 18, kind));
  const sessions = [...four(8, "push"), at(9, 3), ...four(10, "legs"), ...four(11, "pull").slice(0, 2)];
  const list = pastNicknames(sessions, NOVEMBER.map((m) => week(m, true)), NOW);
  assert.deepEqual(list.map((n) => [n.month, n.body, n.soFar]), [["2026-09", "push", false], ["2026-11", "legs", false]]);
  // El de ahora es exactamente el mismo que sale en el inicio.
  assert.deepEqual(list.at(-1), findNickname(sessions, NOVEMBER.map((m) => week(m, true)), NOW));
});

test("la colección va del más raro al más común, y luego por racha", () => {
  const mix = (month: string, body: Nickname["body"], habit: Nickname["habit"]): Nickname => ({ month, soFar: false, rank: 2, met: 2, of: 4, body, habit });
  const common = mix("2026-08", "push", null);
  const rare = mix("2026-07", "full", "nap");
  assert.notEqual(rarityOf(common), rarityOf(rare));
  const list = byRarity([{ nickname: common, streak: 3 }, { nickname: { ...common, month: "2026-09" }, streak: 9 }, { nickname: rare, streak: 1 }]);
  assert.deepEqual(list.map((e) => e.nickname.month), ["2026-07", "2026-09", "2026-08"]);
});
