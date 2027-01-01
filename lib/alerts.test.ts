import assert from "node:assert/strict";
import { test } from "node:test";
import { linkToken, readLink, seal, unseal } from "./alerts/crypto";
import { breakNow, dayIn, isTimeZone, markPlanned, nextStep, type State, weekSoFar } from "./alerts/decide";
import { buildMail } from "./alerts/mail";
import { buildPush, readTarget } from "./alerts/push";
import { setTrip } from "./marks";
import { LANGUAGES, MESSAGES, type Lang } from "./i18n";

process.env.HEVY_CLIENT_SECRET = "secreto-de-prueba";
const DAY = 86_400_000;
const now = Date.UTC(2027, 0, 20, 17);
/** Alguien que entrena cuatro días por semana y lleva `off` sin ir: su límite es 5. */
const dates = (off: number) => {
  const list: string[] = [];
  for (let i = 0, ago = off; i < 40; ago += [1, 2, 1, 3][i % 4], i++) list.push(new Date(now - ago * DAY - 3_600_000).toISOString());
  return list;
};
const state: State = { marks: {}, phase: null, injured: false, tz: "Europe/Madrid" };
const level = (off: number, s: Partial<State> = {}) => breakNow(dates(off), { ...state, ...s }, now)!.level;

test("avisa al pasar el límite, otra vez al doblarlo y nunca más", () => {
  assert.deepEqual([0, 4, 5, 9, 10, 25, 60].map((d) => level(d)), [0, 0, 1, 1, 2, 2, 2]);
  let sent = { sentFor: null as string | null, sentLevel: 0 };
  const mails: number[] = [];
  for (let day = 0; day <= 40; day++) {
    const step = nextStep({ last: "x", level: day >= 10 ? 2 : day >= 5 ? 1 : 0 }, sent);
    if (step.send) mails.push(day);
    sent = step;
  }
  assert.deepEqual(mails, [5, 10]);
  assert.equal(nextStep({ last: "otro", level: 1 }, sent).send, true, "un parón nuevo sí avisa");
});

test("no escribe con vacaciones, lesión, enfermedad o exámenes", () => {
  const today = dayIn("Europe/Madrid", now);
  assert.equal(level(12, { injured: true }), 0);
  assert.equal(level(12, { marks: { [today]: "sick" } }), 0);
  assert.equal(level(12, { marks: setTrip({}, { from: today, days: 3 }) }), 0);
  assert.equal(level(12, { phase: { kind: "busy", days: 0, from: today, until: "2027-03-01", before: { usual: 4, limit: 5 } } }), 0);
});

test("responder que estaba planeado deja el contador a cero", () => {
  const found = breakNow(dates(7), state, now)!;
  assert.equal(found.level, 1);
  const marks = markPlanned({}, found.last, "Europe/Madrid", now);
  assert.equal(level(7, { marks }), 0);
  assert.equal(Object.keys(marks).length, 7);
});

test("sin historial suficiente no escribe", () => {
  assert.equal(breakNow(dates(9).slice(0, 5), state, now), null);
  assert.equal(breakNow([], state, now), null);
});

test("el día depende de la zona horaria de la persona", () => {
  const night = Date.UTC(2027, 0, 20, 23, 30);
  assert.equal(dayIn("Europe/Madrid", night), "2027-01-21");
  assert.equal(dayIn("America/Argentina/Buenos_Aires", night), "2027-01-20");
  assert.equal(isTimeZone("Marte/Base"), false);
});

test("los permisos se cifran y los enlaces no se pueden inventar", () => {
  const sealed = seal("token-de-hevy");
  assert.equal(unseal(sealed), "token-de-hevy");
  assert.ok(!sealed.includes("token"));
  assert.throws(() => unseal(`${sealed.slice(0, -4)}AAAA`));
  const id = "0b5e6f3a-1111-4222-8333-444455556666";
  assert.equal(readLink(linkToken(id)), id);
  assert.equal(readLink(`${id}.falso`), null);
  assert.equal(readLink(linkToken(id).replace("0b5e", "1b5e")), null);
  assert.equal(readLink(undefined), null);
});

test("todos los correos salen completos en cada idioma", () => {
  for (const lang of Object.keys(LANGUAGES) as Lang[]) {
    for (const what of [{ kind: "confirm" }, { kind: "lost" }, { kind: "break", level: 1, days: 6 }, { kind: "break", level: 2, days: 12 }] as const) {
      const mail = buildMail(what, lang, "https://ejemplo.app", "tok");
      assert.ok(mail.subject && mail.text.includes("https://ejemplo.app/"));
      assert.doesNotMatch(mail.html + mail.text, /undefined|null|\[object/);
      assert.equal(mail.html.includes("do=stop"), what.kind !== "confirm", `${lang} ${what.kind}`);
    }
  }
});

test("todos los avisos caben en una notificación y se pueden apagar desde ella", () => {
  for (const lang of Object.keys(LANGUAGES) as Lang[]) {
    for (const what of [{ kind: "welcome" }, { kind: "lost" }, { kind: "break", level: 1, days: 6 }, { kind: "break", level: 2, days: 12 }] as const) {
      const push = buildPush(what, lang, "tok");
      assert.ok(push.title && push.body && push.stopped.title);
      assert.ok(push.actions.some((a) => a.action === "stop" && a.title));
      assert.ok(push.actions.length <= 2, "Android solo enseña dos botones");
      assert.ok(Buffer.byteLength(JSON.stringify(push)) < 3000);
    }
  }
});

test("solo se envían avisos a los servicios de los navegadores", () => {
  const keys = { p256dh: "a", auth: "b" };
  const good = ["https://fcm.googleapis.com/fcm/send/x", "https://web.push.apple.com/x", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://db5p.notify.windows.com/w/?token=x"];
  const bad = ["http://fcm.googleapis.com/x", "https://fcm.googleapis.com.malo.com/x", "https://malo.com/fcm.googleapis.com", "https://localhost/x", "nada"];
  for (const endpoint of good) assert.ok(readTarget({ endpoint, keys }), endpoint);
  for (const endpoint of bad) assert.equal(readTarget({ endpoint, keys }), null, endpoint);
  assert.equal(readTarget(null), null);
  assert.equal(readTarget({ endpoint: good[0] }), null);
});

test("el primer aviso dice que hay una carta, sin enseñarla", () => {
  const note = { text: "No lo dejes", date: "2026-12-02", weeks: 14 };
  for (const lang of Object.keys(LANGUAGES) as Lang[]) {
    const push = buildPush({ kind: "break", level: 1, days: 6 }, lang, "tok", note);
    assert.equal(push.body, MESSAGES[lang].note.push);
    assert.doesNotMatch(JSON.stringify(push), /No lo dejes/);
  }
  assert.equal(buildPush({ kind: "break", level: 1, days: 6 }, "es", "tok").body, MESSAGES.es.alerts.first);
});

test("al guardar un entreno, la semana se cuenta en la zona horaria de la persona", () => {
  // Lunes 7 de diciembre, 23:30 en Nueva York: en el servidor ya es martes.
  const monday = Date.UTC(2026, 11, 8, 4, 30);
  const past = Array.from({ length: 10 }, (_, i) => [1, 3, 5].map((d) => new Date(monday - (i + 1) * 7 * 86_400_000 + (d - 1) * 86_400_000).toISOString())).flat();
  const here: State = { marks: {}, phase: null, injured: false, tz: "America/New_York" };
  assert.deepEqual(weekSoFar([new Date(monday).toISOString(), ...past], here, monday), { done: 1, target: 3 });
  // El domingo anterior por la noche todavía es de la otra semana.
  assert.equal(weekSoFar([new Date(monday - 86_400_000).toISOString(), ...past], here, monday)!.done, 0);
  assert.equal(weekSoFar([new Date(monday).toISOString()], here, monday), null);
});

test("a quien empieza se le avisa según los días que eligió", () => {
  const few = dates(12).slice(0, 2);
  assert.equal(breakNow(few, state, now), null, "sin elegir, no se sabe");
  assert.equal(breakNow(few, { ...state, start: 3 }, now)!.level, 2);
  assert.equal(breakNow(dates(2).slice(0, 2), { ...state, start: 3 }, now)!.level, 0);
  assert.equal(weekSoFar(few, { ...state, start: 3 }, now)!.target, 3);
});

test("el aviso cuenta que la sesión ya está en Hevy, con su carta si la hay", () => {
  const note = { text: "No lo dejes", date: "2026-12-02", weeks: 14 };
  const what = { kind: "break", level: 1, days: 6, easy: "legs" } as const;
  assert.equal(buildPush(what, "es", "tok").body, "Te he dejado una sesión fácil de pierna en tu Hevy. Ábrelo y a entrenar.");
  assert.match(buildPush(what, "es", "tok", note).body, /a entrenar\. Tienes una carta tuya\.$/);
  assert.match(buildPush({ ...what, level: 2, easy: "mixed" }, "es", "tok", note).body, /^Te he dejado una sesión fácil en tu Hevy\. Ábrelo y a entrenar\.$/);
  for (const lang of Object.keys(LANGUAGES) as Lang[]) {
    for (const easy of ["push", "pull", "legs", "upper", "full", "mixed"] as const) {
      assert.match(buildPush({ ...what, easy }, lang, "tok").body, /Hevy/);
      assert.match(buildMail({ ...what, easy }, lang, "https://ejemplo.app", "tok").text, /Hevy/);
    }
  }
});
