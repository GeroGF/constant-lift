import type { Unit } from "../comeback";
import { parseEasy, type EasySaved } from "../easy";
import { getConfig, HevyError, refreshTokens, type HevyTokens } from "../hevy";
import { isLang, type Lang } from "../i18n";
import { parseMarks, type Marks } from "../marks";
import { parseNote, type Note } from "../note";
import { parsePhase, parseStart, type Phase } from "../phase";
import { hash, isId, newSecret, same, seal, unseal } from "./crypto";
import { db } from "./db";
import { markPlanned, type State } from "./decide";
import { readTarget, type PushTarget } from "./push";

/** Sin base de datos o sin la clave de la revisión diaria, la página funciona igual pero no ofrece avisos. */
export const alertsEnabled = () => Boolean(process.env.DATABASE_URL && process.env.CRON_SECRET && getConfig());
/** Los correos son opcionales, para quien no pueda recibir avisos en el móvil. */
export const mailEnabled = () => alertsEnabled() && Boolean(process.env.BREVO_API_KEY && process.env.EMAIL_FROM);

export type Subscriber = State & {
  id: string;
  username: string | null;
  email: string | null;
  lang: Lang;
  confirmed: boolean;
  push: PushTarget | null;
  pausedUntil: Date | null;
  /** Hevy dejó de aceptar el permiso: hay que volver a conectar. */
  lost: boolean;
  sentFor: string | null;
  sentLevel: number;
  /** Si falta, se le deja la sesión fácil en Hevy. */
  ready: boolean;
  /** Por qué no se pudo la última vez, si es algo que puede arreglar. */
  readyProblem: ReadyProblem | null;
  unit: Unit;
  easy: EasySaved | null;
};
export type ReadyProblem = "limit" | "scope";

function toSubscriber(r: Record<string, unknown>): Subscriber {
  return {
    id: r.id as string,
    username: r.username as string | null,
    email: r.email as string | null,
    push: readTarget(r.push),
    pausedUntil: r.paused_until instanceof Date && r.paused_until.getTime() > Date.now() ? r.paused_until : null,
    lang: isLang(r.lang) ? r.lang : "en",
    tz: r.tz as string,
    confirmed: r.confirmed as boolean,
    lost: r.refresh_token === null,
    marks: parseMarks(JSON.stringify(r.marks)),
    phase: parsePhase(JSON.stringify(r.phase)),
    injured: r.injured as boolean,
    start: r.start_days as number | null,
    note: parseNote(JSON.stringify(r.note)),
    sentFor: r.sent_for as string | null,
    sentLevel: r.sent_level as number,
    ready: r.ready as boolean,
    readyProblem: r.ready_problem === "limit" || r.ready_problem === "scope" ? r.ready_problem : null,
    unit: r.unit === "lb" ? "lb" : "kg",
    easy: parseEasy(r.easy),
  };
}

/** La cookie lleva el id y un secreto; en la base de datos solo está su huella. */
export async function findByCookie(cookie: string | undefined) {
  if (!cookie || !alertsEnabled()) return null;
  const [id, secret] = cookie.split(".");
  if (!isId(id) || !secret) return null;
  const sql = await db();
  const [row] = await sql`select * from alerts where id = ${id}`;
  return row && same(row.secret_hash, hash(secret)) ? toSubscriber(row) : null;
}

export async function findById(id: string) {
  const sql = await db();
  const [row] = await sql`select * from alerts where id = ${id}`;
  return row ? toSubscriber(row) : null;
}

export type Details = State & { lang: Lang; unit: Unit; email?: string };

/** Da de alta a alguien, aún sin ningún canal activo. Devuelve el valor de su cookie. */
export async function create(d: Details, username: string | undefined, hevyUser: string | undefined, refreshToken: string) {
  const sql = await db();
  const secret = newSecret();
  const [row] = await sql`
    insert into alerts (secret_hash, username, hevy_user, email, lang, tz, refresh_token, marks, phase, injured, start_days, note, unit)
    values (${hash(secret)}, ${username ?? null}, ${hevyUser ?? null}, ${d.email ?? null}, ${d.lang}, ${d.tz}, ${seal(refreshToken)},
            ${sql.json(d.marks)}, ${d.phase ? sql.json(d.phase) : null}, ${d.injured}, ${d.start ?? null}, ${d.note ? sql.json(d.note) : null}, ${d.unit})
    returning id`;
  return { id: row.id as string, cookie: `${row.id}.${secret}` };
}

export async function changeEmail(id: string, email: string) {
  const sql = await db();
  await sql`update alerts set email = ${email}, confirmed = confirmed and email = ${email} where id = ${id}`;
}

export async function saveState(id: string, s: State & { lang: Lang; unit: Unit }) {
  const sql = await db();
  await sql`
    update alerts set marks = ${sql.json(s.marks)}, phase = ${s.phase ? sql.json(s.phase) : null},
      injured = ${s.injured}, start_days = ${s.start ?? null}, note = ${s.note ? sql.json(s.note) : null}, tz = ${s.tz}, lang = ${s.lang}, unit = ${s.unit} where id = ${id}`;
}

/** Activa los avisos en un dispositivo. Si ya estaba en otra alta, la nueva la sustituye. */
export async function setPush(id: string, push: PushTarget) {
  const sql = await db();
  await sql.begin(async (tx) => {
    await tx`delete from alerts where push->>'endpoint' = ${push.endpoint} and id <> ${id}`;
    await tx`update alerts set push = ${tx.json(push)}, paused_until = null where id = ${id}`;
  });
}

export async function dropPush(id: string) {
  const sql = await db();
  await sql`update alerts set push = null where id = ${id}`;
}

export async function pause(id: string, until: Date | null) {
  const sql = await db();
  await sql`update alerts set paused_until = ${until} where id = ${id}`;
}

export async function setReady(id: string, ready: boolean, unit: Unit) {
  const sql = await db();
  await sql`update alerts set ready = ${ready}, ready_problem = null, unit = ${unit} where id = ${id}`;
}

export async function setEasy(id: string, easy: EasySaved) {
  const sql = await db();
  await sql`update alerts set easy = ${sql.json(easy)}, ready_problem = null where id = ${id}`;
}

export async function setReadyProblem(id: string, problem: ReadyProblem) {
  const sql = await db();
  await sql`update alerts set ready_problem = ${problem} where id = ${id}`;
}

/** Confirma el correo. Si esa dirección ya estaba en otra alta, la nueva la sustituye. */
export async function confirm(id: string) {
  const sql = await db();
  return sql.begin(async (tx) => {
    const [row] = await tx`update alerts set confirmed = true where id = ${id} returning email`;
    if (!row) return false;
    await tx`delete from alerts where email = ${row.email} and id <> ${id}`;
    return true;
  });
}

export async function planned(id: string) {
  const sub = await findById(id);
  if (!sub) return false;
  if (sub.sentFor) await saveState(id, { ...sub, marks: markPlanned(sub.marks, sub.sentFor, sub.tz, Date.now()) });
  return true;
}

/** Borra todo lo guardado. Devuelve el permiso de Hevy, para que la sesión siga abierta. */
export async function remove(id: string) {
  const sql = await db();
  const [row] = await sql`delete from alerts where id = ${id} returning refresh_token`;
  return row?.refresh_token ? unseal(row.refresh_token) : null;
}

/** Guarda un permiso nuevo cuando alguien que ya tenía avisos vuelve a conectar. */
export async function saveTokens(id: string, tokens: HevyTokens) {
  const sql = await db();
  await sql`
    update alerts set refresh_token = ${seal(tokens.refresh_token)}, access_token = ${seal(tokens.access_token)},
      access_until = ${until(tokens)}, hevy_user = coalesce(${tokens.user_id ?? null}, hevy_user) where id = ${id}`;
}

const until = (tokens: HevyTokens) => new Date(Date.now() + tokens.expires_in * 1000);

export class LostError extends Error {}

/**
 * Un acceso válido a Hevy. La llave para renovarlo es de un solo uso, así que se
 * bloquea la fila: la página y el aviso diario nunca la gastan a la vez.
 */
export async function freshAccess(id: string): Promise<{ token: string; seconds: number }> {
  const sql = await db();
  const result = await sql.begin(async (tx) => {
    const [row] = await tx`select refresh_token, access_token, access_until from alerts where id = ${id} for update`;
    if (!row?.refresh_token) return null;
    const left = row.access_until ? (row.access_until.getTime() - Date.now()) / 1000 : 0;
    if (row.access_token && left > 180) return { token: unseal(row.access_token), seconds: Math.floor(left) };
    try {
      const tokens = await refreshTokens(unseal(row.refresh_token));
      await tx`
        update alerts set refresh_token = ${seal(tokens.refresh_token)}, access_token = ${seal(tokens.access_token)},
          access_until = ${until(tokens)} where id = ${id}`;
      return { token: tokens.access_token, seconds: tokens.expires_in };
    } catch (error) {
      // Solo se da por perdido si Hevy lo rechaza; un fallo de red se reintenta otro día.
      if (!(error instanceof HevyError) || ![400, 401].includes(error.status)) throw error;
      await tx`update alerts set refresh_token = null, access_token = null where id = ${id}`;
      return null;
    }
  });
  if (!result) throw new LostError("Hevy ya no acepta el permiso");
  return result;
}

export function readState(body: Record<string, unknown>): { marks: Marks; phase: Phase | null; injured: boolean; note: Note | null; start: number | null } {
  const marks = Object.entries(parseMarks(JSON.stringify(body.marks ?? {}))).slice(-1500);
  return { marks: Object.fromEntries(marks), phase: parsePhase(JSON.stringify(body.phase ?? null)), injured: body.injured === true, start: parseStart(body.start), note: parseNote(JSON.stringify(body.note ?? null)) };
}
