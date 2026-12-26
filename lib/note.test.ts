import assert from "node:assert/strict";
import { test } from "node:test";
import { LETTERS_MAX, parseLetters, parseNote, wantsAnother } from "./note";

const letter = { text: "No lo dejes", date: "2026-12-02", weeks: 14 };

test("la carta se guarda con lo suyo y nada más", () => {
  assert.deepEqual(parseNote(JSON.stringify({ ...letter, read: "2026-12-20", asked: true, otra: 1 })), { ...letter, read: "2026-12-20", asked: true });
  assert.deepEqual(parseNote(JSON.stringify({ ...letter, read: "ayer", asked: "sí" })), letter);
  for (const bad of ["", "null", "[]", "{", JSON.stringify({ ...letter, text: " " }), JSON.stringify({ ...letter, weeks: -1 })]) assert.equal(parseNote(bad), null, bad);
});

test("las cartas viejas: se saltan las rotas y se quedan las últimas", () => {
  assert.deepEqual(parseLetters(JSON.stringify([letter, null, { text: 1 }])), [letter]);
  assert.equal(parseLetters(JSON.stringify(Array(LETTERS_MAX + 5).fill(letter))).length, LETTERS_MAX);
  assert.deepEqual(parseLetters("{}"), []);
  assert.deepEqual(parseLetters(null), []);
});

test("se pide otra al volver, no el día que se lee", () => {
  const read = { ...letter, read: "2026-12-20" };
  assert.equal(wantsAnother(letter, "2026-12-25"), false);
  assert.equal(wantsAnother(read, "2026-12-14"), false);
  assert.equal(wantsAnother(read, "2026-12-20"), true);
  assert.equal(wantsAnother({ ...read, asked: true }, "2026-12-22"), false);
  assert.equal(wantsAnother(null, "2026-12-22"), false);
});
