import { saveEasy, suggestEasy } from "../easy";
import { getExerciseTemplates, getWorkoutDates, getWorkouts, HevyError } from "../hevy";
import type { Kind } from "../muscles";
import { daysSince } from "../rhythm";
import { db } from "./db";
import { breakNow, nextStep } from "./decide";
import { GoneError, sendPush } from "./push";
import { sendMail } from "./send";
import { dropPush, findById, freshAccess, LostError, mailEnabled, setEasy, setReadyProblem, type Subscriber } from "./store";

const AT_ONCE = 4;
const TIME_LIMIT = 45_000; // la función se corta a los 60 segundos

/** Lo que puede tardar en dejar la sesión: el aviso sale igual, con ella o sin ella. */
const READY_LIMIT = 12_000;
/** A partir de aquí el peso ya no baja más: no hace falta ponerla al día. */
const SETTLED = 60;

export type Outcome = "quiet" | "sent" | "lost" | "gone" | "failed";

/** Al móvil si se puede; si no, al correo. */
async function notify(sub: Subscriber, what: { kind: "lost" } | { kind: "break"; level: 1 | 2; days: number; easy?: Kind }) {
  const mail = sub.confirmed && sub.email && mailEnabled() ? { ...sub, email: sub.email } : null;
  if (!sub.push) return mail ? sendMail(mail, what) : undefined;
  try {
    await sendPush({ ...sub, push: sub.push }, what);
  } catch (error) {
    if (!(error instanceof GoneError)) throw error;
    // Quitó los avisos desde su móvil: se respeta y no se vuelve a intentar.
    await dropPush(sub.id);
    if (!mail) throw error;
    await sendMail(mail, what);
  }
}

/**
 * Deja la sesión fácil guardada en Hevy, siempre en la misma rutina. Si el parón se
 * alarga y toca menos peso, la pone al día. Devuelve qué músculos trabaja, si está guardada.
 */
async function leaveEasy(sub: Subscriber, token: string, last: string, now: number): Promise<Kind | undefined> {
  const had = sub.easy?.after === last ? sub.easy : null;
  const days = daysSince(last, now);
  if (had && (!had.auto || days > SETTLED)) return had.kind;
  const [workouts, templates] = await Promise.all([getWorkouts(token), getExerciseTemplates(token)]);
  const next = suggestEasy(workouts, templates, days);
  // Entre medias puede haber guardado un entreno: entonces ya no falta.
  if (!next || workouts[0].start_time !== last) return undefined;
  if (had && had.workout === next.workout.id && had.cut === next.cut && had.unit === sub.unit) return had.kind;
  const saved = await saveEasy(token, sub.easy?.routine, sub.lang, { ...next, unit: sub.unit, templates, history: workouts });
  if (!saved) return undefined;
  await setEasy(sub.id, { after: last, workout: next.workout.id, cut: next.cut, unit: sub.unit, kind: next.kind, title: saved.title, routine: saved.id ?? null, auto: true });
  return next.kind;
}

/** Nunca deja a nadie sin aviso: si Hevy falla o tarda, se manda el de siempre. */
async function tryEasy(sub: Subscriber, token: string, last: string, now: number) {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error("Hevy tarda demasiado")), READY_LIMIT)));
  try {
    return await Promise.race([leaveEasy(sub, token, last, now), late]);
  } catch (error) {
    console.error("Sesión sin dejar en Hevy:", (error as Error).message);
    if (error instanceof HevyError && error.status === 403) {
      await setReadyProblem(sub.id, error.code === "routine-limit-exceeded" ? "limit" : "scope").catch(() => {});
    }
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

async function check(sub: Subscriber, now: number): Promise<Outcome> {
  const sql = await db();
  try {
    const { token } = await freshAccess(sub.id);
    const found = breakNow(await getWorkoutDates(token), sub, now);
    if (!found) return "quiet";
    const step = nextStep(found, sub);
    // Se apunta antes de enviar: es mejor perder un correo que mandarlo dos veces.
    await sql`update alerts set sent_for = ${step.sentFor}, sent_level = ${step.sentLevel} where id = ${sub.id}`;
    const easy = sub.ready && found.level > 0 ? await tryEasy(sub, token, found.last, now) : undefined;
    if (!step.send) return "quiet";
    try {
      await notify(sub, { kind: "break", level: found.level as 1 | 2, days: found.days, easy });
    } catch (error) {
      if (error instanceof GoneError) return "gone";
      await sql`update alerts set sent_for = ${sub.sentFor}, sent_level = ${sub.sentLevel} where id = ${sub.id}`;
      throw error;
    }
    return "sent";
  } catch (error) {
    if (error instanceof LostError) {
      await notify(sub, { kind: "lost" }).catch((e: Error) => console.error("Aviso sin enviar:", e.message));
      return "lost";
    }
    console.error("Aviso fallido:", (error as Error).message);
    return "failed";
  }
}

/** Revisa a todo el mundo, empezando por quien lleva más tiempo sin revisar. */
export async function runDaily(now = Date.now()) {
  const sql = await db();
  const started = Date.now();
  await sql`delete from mails where at < now() - interval '2 days'`;
  await sql`delete from alerts where not confirmed and push is null and created_at < now() - interval '30 days'`;
  // Con 20 horas de margen, llamar dos veces el mismo día no repite el trabajo.
  const rows = await sql`
    select id from alerts where (push is not null or (confirmed and email is not null)) and refresh_token is not null
      and (paused_until is null or paused_until < ${new Date(now)})
      and (checked_at is null or checked_at < ${new Date(now - 20 * 3_600_000)})
    order by checked_at nulls first limit 500`;
  const totals: Record<Outcome, number> = { quiet: 0, sent: 0, lost: 0, gone: 0, failed: 0 };
  const queue = rows.map((r) => r.id as string);
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let id = queue.shift(); id && Date.now() - started < TIME_LIMIT; id = queue.shift()) {
        const [claimed] = await sql`
          update alerts set checked_at = ${new Date(now)} where id = ${id}
            and (checked_at is null or checked_at < ${new Date(now - 20 * 3_600_000)}) returning id`;
        const sub = claimed && (await findById(id));
        if (sub) totals[await check(sub, now)]++;
      }
    }),
  );
  return totals;
}
