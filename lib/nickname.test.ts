import assert from "node:assert/strict";
import { test } from "node:test";
import type { Week } from "./band";
import { MESSAGES } from "./i18n";
import type { Kind } from "./muscles";
import { BODIES, byRarity, findNickname, HABITS, NAMES, nicknameId, nicknameSessions, pastNicknames, RARITIES, rarityOf, SECRETS, type Nickname } from "./nickname";

const NOW = new Date(2026, 11, 10, 12).getTime();
const at = (month: number, day: number, hour = 18, kind: Kind = "legs", minutes = 60) => {
  const start = new Date(2026, month, day, hour);
  return { start: start.toISOString(), end: new Date(+start + minutes * 60_000).toISOString(), kind };
};
const week = (monday: string, met: boolean, more: Partial<Week> = {}): Week => ({ monday, last: monday, met, excused: false, current: false, gold: false, weeks: 0, ...more });
const NOVEMBER = ["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23"];

test("el mote sale del mes anterior: rango, cuerpo y costumbre", () => {
  const n = findNickname([at(10, 3, 7), at(10, 5, 7), at(10, 7, 19, "push"), at(11, 1, 23, "pull"), at(11, 2, 23, "pull")], NOVEMBER.map((m, i) => week(m, i > 0)), NOW)!;
  assert.deepEqual(n, { month: "2026-11", soFar: false, rank: 3, met: 3, of: 4, body: "legs", second: false, name: (2026 * 12 + 11) % 3, habit: "early", secret: null });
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
    const all = [0, 1, 2, 3, 4].flatMap((r) => BODIES.flatMap((b) => nick.bodies[b].flatMap((name) => [null, ...HABITS].map((h) => [nick.ranks[r], name, h && nick.habits[h][0]].filter(Boolean).join(" ")))));
    for (const b of BODIES) assert.equal(nick.bodies[b].length, NAMES, lang);
    assert.equal(new Set([...all, ...SECRETS.map((x) => nick.secrets[x][0])]).size, 912, lang);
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
  const mix = (month: string, body: Nickname["body"], habit: Nickname["habit"]): Nickname => ({ month, soFar: false, rank: 2, met: 2, of: 4, body, second: false, name: 0, habit, secret: null });
  const common = mix("2026-08", "push", null);
  const rare = mix("2026-07", "full", "nap");
  assert.notEqual(rarityOf(common), rarityOf(rare));
  const list = byRarity([{ nickname: common, streak: 3 }, { nickname: { ...common, month: "2026-09" }, streak: 9 }, { nickname: rare, streak: 1 }]);
  assert.deepEqual(list.map((e) => e.nickname.month), ["2026-07", "2026-09", "2026-08"]);
});

const secret = (month: number, days: [number, Kind][], before: [number, Kind][] = []) =>
  findNickname([...before.map(([d, k]) => at(month - 1, d, 18, k)), ...days.map(([d, k]) => at(month, d, 18, k))], [], new Date(2026, month + 1, 10).getTime())!.secret;

test("los días señalados dan un mote secreto", () => {
  assert.equal(secret(9, [[31, "legs"]]), "halloween");
  assert.equal(secret(1, [[14, "legs"]]), "valentine");
  assert.equal(secret(11, [[25, "legs"], [31, "legs"]]), "newYear");
  assert.equal(secret(9, [[30, "legs"]]), null);
});

test("las manos de póker salen de lo que se entrena cada semana", () => {
  // El 2 de noviembre de 2026 es lunes.
  assert.equal(secret(10, [[2, "push"], [4, "push"], [6, "pull"], [7, "pull"]]), null, "una doble pareja la tiene cualquiera");
  assert.equal(secret(10, [[2, "push"], [4, "push"], [6, "push"], [7, "pull"]]), "trio");
  assert.equal(secret(10, [[2, "push"], [3, "push"], [5, "push"], [6, "pull"], [7, "pull"]]), "fullHouse");
  assert.equal(secret(10, [[2, "push"], [3, "push"], [5, "push"], [6, "push"], [9, "pull"]]), "poker");
  assert.equal(secret(10, [[2, "push"], [9, "push"], [16, "push"], [23, "push"]]), "flush");
  assert.equal(secret(10, [[2, "push"], [3, "pull"], [4, "legs"], [5, "push"], [6, "pull"]]), "straight");
  assert.equal(secret(10, [2, 3, 4, 5, 6].map((d) => [d, "legs"])), "straightFlush");
  assert.equal(secret(10, [[2, "push"], [3, "pull"], [4, "legs"], [5, "upper"], [6, "full"]]), "royal");
  assert.equal(secret(10, [2, 4, 6, 9, 11, 13].map((d) => [d, "full"])), null, "cuerpo entero no es un palo");
});

test("la misma mano no se repite nunca", () => {
  const trio: [number, Kind][] = [[5, "push"], [7, "push"], [9, "push"], [10, "pull"]];
  assert.equal(secret(10, [[2, "push"], [4, "push"], [6, "push"], [7, "pull"]], trio), null);
});

test("ningún mote se repite mientras quede otro que encaje", () => {
  // Diez meses calcados: tres grupos, sin costumbre y con el objetivo cumplido.
  const day = (month: number, d: number, hour: number, kind: Kind) => {
    const start = new Date(2026, month, d, hour);
    return { start: start.toISOString(), end: new Date(+start + 60 * 60_000).toISOString(), kind };
  };
  const months = Array.from({ length: 10 }, (_, m) => [day(m, 3, 10, "legs"), day(m, 10, 12, "legs"), day(m, 17, 18, "push"), day(m, 24, 20, "pull"), day(m, 26, 13, "legs")]).flat();
  const list = pastNicknames(months, [], NOW);
  const words = (n: Nickname) => [n.rank, n.body, n.name, n.habit, n.secret].join();
  assert.equal(list.length, 10);
  assert.equal(new Set(list.map(words)).size >= 9, true, list.map(words).join(" | "));
  assert.equal(list[0].body, "legs");
  assert.equal(list[0].second, false);
  assert.ok(list.some((n) => n.second), "cuando se acaban los de pierna, tira de lo segundo que más entrenó");
  for (let i = 1; i < list.length; i++) assert.notEqual(words(list[i]), words(list[i - 1]));
  // Añadir un mes no cambia los que ya se habían ganado.
  assert.deepEqual(pastNicknames(months.slice(0, 40), [], NOW), list.slice(0, 8));
});

test("las costumbres nuevas también se reconocen", () => {
  const habit = (list: ReturnType<typeof at>[], more = {}) => findNickname(list.map((x) => ({ ...x, ...more })), [], NOW)!.habit;
  const spread = [[4, 10], [10, 12], [12, 18], [18, 20], [20, 11]].map(([d, h]) => at(10, d, h));
  assert.equal(habit(spread), null);
  assert.equal(habit(spread, { record: true }), "record");
  assert.equal(habit(spread, { volume: 12_000 }), "heavy");
  assert.equal(habit([4, 10, 12, 18].map((d) => at(10, d, 18))), "punctual");
  assert.equal(habit([[2, 10], [9, 12], [16, 18], [23, 20], [30, 11]].map(([d, h]) => at(10, d, h))), "monday");
});

test("un récord cuenta cuando el ejercicio ya se conoce", () => {
  const lift = (day: number, kg: number) => ({ id: String(day), title: "", start_time: at(10, day).start, end_time: at(10, day).end, exercises: [{ title: "", exercise_template_id: "x", sets: [{ type: "normal", weight_kg: kg, reps: 10 }] }] });
  const list = nicknameSessions([lift(6, 60), lift(5, 60), lift(4, 55), lift(3, 52), lift(2, 50)], {});
  assert.deepEqual(list.map((x) => x.record), [false, false, false, true, false]);
  assert.equal(list[0].volume, 500);
});
