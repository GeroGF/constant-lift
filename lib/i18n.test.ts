import assert from "node:assert/strict";
import { test } from "node:test";
import { formatFor, LANGUAGES, MESSAGES, pickLang, type Lang } from "./i18n";

const langs = Object.keys(LANGUAGES) as Lang[];

/** Todos los textos, llamando a las plantillas con 0, 1 y varios. */
function texts(node: unknown, path = ""): [string, string][] {
  if (typeof node === "string") return [[path, node]];
  if (typeof node === "function") return [0, 1, 5].map((n) => [`${path}(${n})`, (node as (...a: unknown[]) => string)(n, 4)]);
  return Object.entries(node as object).flatMap(([k, v]) => texts(v, `${path}.${k}`));
}

test("todos los idiomas tienen los mismos textos y ninguno vacío", () => {
  const paths = texts(MESSAGES.en).map(([p]) => p);
  for (const lang of langs) {
    const list = texts(MESSAGES[lang]);
    assert.deepEqual(list.map(([p]) => p), paths, lang);
    for (const [path, text] of list) {
      assert.ok(text.trim(), `${lang}${path} está vacío`);
      assert.doesNotMatch(text, /undefined|\[object|\$\{| {2}/, `${lang}${path}`);
    }
  }
});

test("no queda ninguna frase en inglés sin traducir", () => {
  const english = new Map(texts(MESSAGES.en));
  for (const lang of langs.filter((l) => l !== "en")) {
    const same = texts(MESSAGES[lang]).filter(([p, s]) => p !== ".meta.title" && s.split(" ").length > 3 && english.get(p) === s);
    assert.deepEqual(same, [], lang);
  }
});

test("elige el idioma guardado, luego el del navegador y si no inglés", () => {
  assert.equal(pickLang("fr", "es-ES,es;q=0.9"), "fr");
  assert.equal(pickLang(undefined, "es-ES,es;q=0.9,en;q=0.8"), "es");
  assert.equal(pickLang(undefined, "ja,en;q=0.5,de;q=0.8"), "de");
  assert.equal(pickLang(undefined, "pt-BR"), "pt");
  assert.equal(pickLang("toString", "ja-JP"), "en");
  assert.equal(pickLang(undefined, null), "en");
});

test("los pesos y las semanas se escriben como en cada idioma", () => {
  assert.equal(formatFor("en").weight(82.5, "kg"), "82.5 kg");
  assert.equal(formatFor("es").weight(82.5, "kg"), "82,5 kg");
  assert.deepEqual(formatFor("es").weekdays, ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]);
});
