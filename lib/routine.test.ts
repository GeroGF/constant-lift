import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { isEasyTitle, isNextTitle } from "./easy";
import { HevyError, saveRoutine } from "./hevy";
import { LANGUAGES, MESSAGES, type Lang } from "./i18n";

const real = globalThis.fetch;
afterEach(() => void (globalThis.fetch = real));

type Row = { id: string; title: string; updated_at: string; exercises?: { exercise_template_id: string; rest_seconds: number | string | null }[] };
/** Un Hevy de mentira. `silent`: crea la rutina pero no dice cuál es, como a veces hace el de verdad. */
function hevy(rows: Row[], { silent = false, list = 200 } = {}) {
  const calls: string[] = [];
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    const u = new URL(url);
    const method = init?.method ?? "GET";
    if (method === "GET") {
      if (list !== 200) return new Response("{}", { status: list, headers: { "retry-after": "0.01" } });
      const page = Number(u.searchParams.get("page"));
      return Response.json({ page_count: Math.ceil(rows.length / 10), routines: rows.slice((page - 1) * 10, page * 10) });
    }
    const { routine } = JSON.parse(String(init?.body));
    if (method === "PUT") {
      const row = rows.find((r) => r.id === u.pathname.split("/").pop());
      calls.push(`PUT ${row?.id ?? "?"}`);
      if (!row) return new Response("{}", { status: 404 });
      Object.assign(row, { title: routine.title, exercises: routine.exercises });
      return Response.json({ routine: [row] });
    }
    const row = { id: `n${rows.length}`, title: routine.title, updated_at: "2027-01-01T00:00:00Z" };
    rows.push(row);
    calls.push(`POST ${row.id}`);
    return silent ? new Response(null, { status: 201 }) : Response.json({ routine: [row] }, { status: 201 });
  }) as typeof fetch;
  return calls;
}
const save = (title: string, known?: string) => saveRoutine("t", known, { title, notes: "", exercises: [] }, isEasyTitle);
const mine = (n: number): Row[] => Array.from({ length: n }, (_, i) => ({ id: `m${i}`, title: `Pierna ${i}`, updated_at: "2026-12-30T00:00:00Z" }));

test("aunque Hevy no diga qué rutina ha creado, la siguiente vez se usa la misma", async () => {
  const rows = mine(12);
  const calls = hevy(rows, { silent: true });
  assert.equal(await save("Vuelta suave: Pierna"), "n12");
  assert.equal(await save("Vuelta suave: Empuje"), "n12");
  assert.equal(await save("Easy return: Push", "n12"), "n12");
  assert.deepEqual(calls, ["POST n12", "PUT n12", "PUT n12"]);
  assert.equal(rows.length, 13);
});

test("si había varias repetidas se usa la última, y las de la persona no se tocan", async () => {
  const rows = [...mine(3), { id: "a", title: "Vuelta suave: Pierna", updated_at: "2026-12-01T00:00:00Z" }, { id: "b", title: "Reprise douce : Push", updated_at: "2026-12-20T00:00:00Z" }];
  const calls = hevy(rows);
  assert.equal(await save("Vuelta suave: Tirón"), "b");
  assert.equal(await save("Vuelta suave: Tirón", "borrada"), "b");
  assert.deepEqual(calls, ["PUT b", "PUT b"]);
  assert.deepEqual(rows.slice(0, 3), mine(3));
});

test("si no se pueden leer las rutinas por un fallo, no se crea otra por si acaso", async () => {
  const calls = hevy([], { list: 500 });
  await assert.rejects(save("Vuelta suave: Pierna"), HevyError);
  assert.deepEqual(calls, []);
  // Sin permiso o con la lista vacía sí se crea.
  for (const list of [403, 404]) assert.match((await (hevy([], { list }), save("Vuelta suave: Pierna")))!, /^n/);
});

test("cada rutina se reconoce en los seis idiomas y no se confunde con otras", () => {
  for (const lang of Object.keys(LANGUAGES) as Lang[]) {
    const t = MESSAGES[lang];
    assert.ok(isEasyTitle(t.session.routineTitle("Pierna")) && !isNextTitle(t.session.routineTitle("Pierna")), lang);
    assert.ok(isNextTitle(t.next.routineTitle("Pierna")) && !isEasyTitle(t.next.routineTitle("Pierna")), lang);
  }
  for (const title of ["Pierna", "Mi vuelta suave", "", "Next"]) assert.ok(!isEasyTitle(title) && !isNextTitle(title), title);
});

test("el descanso es el que la persona tiene puesto, y guardar otra vez no lo borra", async () => {
  const at = (id: string, rest_seconds: number | string | null) => ({ exercise_template_id: id, rest_seconds });
  const rows: Row[] = [
    { id: "m", title: "Pierna", updated_at: "2026-12-30T00:00:00Z", exercises: [at("squat", 180), at("curl", 60)] },
    { id: "b", title: "Vuelta suave: Pierna", updated_at: "2026-12-20T00:00:00Z", exercises: [at("squat", "90"), at("curl", null)] },
  ];
  hevy(rows);
  await saveRoutine("t", "b", { title: "Vuelta suave: Pierna", notes: "", exercises: ["squat", "curl", "calf"].map((exercise_template_id) => ({ exercise_template_id })) }, isEasyTitle);
  assert.deepEqual(rows[1].exercises, [at("squat", 90), at("curl", 60), at("calf", null)]);
  assert.deepEqual(rows[0].exercises, [at("squat", 180), at("curl", 60)]);
});
