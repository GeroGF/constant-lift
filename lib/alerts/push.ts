import { createECDH, hkdfSync } from "node:crypto";
import webpush from "web-push";
import { MESSAGES, type Lang } from "../i18n";
import type { Kind } from "../muscles";
import type { Note } from "../note";
import { linkToken } from "./crypto";
import { siteUrl } from "./site";

export type PushTarget = { endpoint: string; keys: { p256dh: string; auth: string } };
export type PushKind = { kind: "welcome" } | { kind: "break"; level: 1 | 2; days: number; easy?: Kind } | { kind: "lost" }
  /** Un entreno recién guardado: lo que lleva esta semana y su objetivo, si se sabe. */
  | { kind: "cheer"; week: { done: number; target: number } | null; injured: boolean };

/** El navegador ya no quiere avisos: se quitaron desde los ajustes o caducaron. */
export class GoneError extends Error {}
/** El servicio de avisos no lo aceptó. El mensaje es un código corto que se puede enseñar. */
export class PushError extends Error {}

/** Las llaves que piden los navegadores salen del Client Secret: no hay nada más que configurar. */
let keys: { publicKey: string; privateKey: string } | undefined;
export function pushKeys() {
  if (keys) return keys;
  const secret = process.env.HEVY_CLIENT_SECRET?.trim();
  if (!secret) throw new Error("Falta HEVY_CLIENT_SECRET");
  const curve = createECDH("prime256v1");
  const seed = Buffer.from(hkdfSync("sha256", secret, "constant-lift", "push", 32));
  curve.setPrivateKey(seed);
  return (keys = { publicKey: curve.getPublicKey("base64url"), privateKey: seed.toString("base64url") });
}

// Solo los servicios de avisos de los navegadores: así nadie usa el servidor para llamar a otro sitio.
const SERVICES = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/];

export function readTarget(value: unknown): PushTarget | null {
  const v = value as PushTarget | null;
  const short = (s: unknown, max: number): s is string => typeof s === "string" && s.length > 0 && s.length <= max;
  if (!v || !short(v.endpoint, 1500) || !short(v.keys?.p256dh, 200) || !short(v.keys?.auth, 100)) return null;
  try {
    const url = new URL(v.endpoint);
    const known = SERVICES.some((s) => s.test(url.hostname)) || (process.env.PUSH_TEST_HOST !== undefined && url.host === process.env.PUSH_TEST_HOST);
    if (url.protocol !== "https:" || !known) return null;
  } catch {
    return null;
  }
  return { endpoint: v.endpoint, keys: { p256dh: v.keys.p256dh, auth: v.keys.auth } };
}

/** «Te he dejado una sesión fácil de pierna en tu Hevy.» */
export const readyText = (kind: Kind, lang: Lang) => MESSAGES[lang].alerts.ready(kind === "mixed" ? null : MESSAGES[lang].kinds[kind].toLowerCase());

/** Lo que recibe `public/sw.js`. Los textos van aquí para que salgan en su idioma. La carta no se cuenta: se abre en la página. */
export function buildPush(what: PushKind, lang: Lang, token: string, note?: Note | null) {
  const t = MESSAGES[lang];
  const stop = { action: "stop", title: t.alerts.stop };
  const base = { lang, token, stopped: { title: t.alerts.stoppedTitle, body: t.alerts.stopped }, planned: { title: t.link.planned.done, body: t.link.planned.after } };
  if (what.kind === "welcome") return { ...base, title: t.alerts.welcomeTitle, body: t.alerts.welcome, icon: "/push-happy.png", url: "/", actions: [stop] };
  if (what.kind === "lost") return { ...base, title: t.mail.lost.title, body: t.mail.lost.text, icon: "/push-sad.png", url: "/", actions: [stop] };
  if (what.kind === "cheer") {
    const c = t.alerts.cheer;
    const body = what.injured ? c.injured : what.week ? c.week(what.week.done, what.week.target) : c.look;
    return { ...base, title: c.title, body, icon: "/push-happy.png", url: "/", actions: [stop], workout: true };
  }
  const easy = what.easy && readyText(what.easy, lang);
  const letter = what.level === 1 && note;
  return {
    ...base,
    title: t.says.off.title[what.level - 1](what.days),
    body: easy ? (letter ? `${easy} ${t.note.got}` : easy) : letter ? t.note.push : what.level === 1 ? t.alerts.first : t.says.off.long,
    icon: what.level === 1 ? "/push-sad.png" : "/push-very-sad.png",
    url: "/?open=push",
    actions: [{ action: "planned", title: t.replies.planned }, stop],
  };
}

export async function sendPush(to: { id: string; lang: Lang; push: PushTarget; note?: Note | null }, what: PushKind) {
  const site = siteUrl();
  try {
    await webpush.sendNotification(to.push, JSON.stringify(buildPush(what, to.lang, linkToken(to.id), to.note)), {
      vapidDetails: { subject: site.startsWith("https:") ? site : "mailto:dev@example.com", ...pushKeys() },
      TTL: 60 * 60 * 24, // si el móvil está apagado más de un día, el aviso ya no tiene sentido
      urgency: "normal",
      timeout: 10_000,
    });
  } catch (error) {
    const { statusCode: status, body } = error as { statusCode?: number; body?: string };
    if (status === 404 || status === 410) throw new GoneError("suscripción caducada");
    // Apple y Google explican el motivo en una palabra: { "reason": "BadJwtToken" }.
    const reason = /"reason"\s*:\s*"(\w{1,40})"/.exec(body ?? "")?.[1];
    throw new PushError(["push", status ?? (error as { code?: string }).code ?? "red", reason].filter(Boolean).join(" "));
  }
}
