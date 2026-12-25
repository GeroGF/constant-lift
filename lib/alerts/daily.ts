import { getWorkoutDates } from "../hevy";
import { db } from "./db";
import { breakNow, nextStep } from "./decide";
import { sendMail } from "./send";
import { findById, freshAccess, LostError, type Subscriber } from "./store";

const AT_ONCE = 4;
const TIME_LIMIT = 45_000; // la función se corta a los 60 segundos

export type Outcome = "quiet" | "sent" | "lost" | "failed";

async function check(sub: Subscriber, now: number): Promise<Outcome> {
  const sql = await db();
  try {
    const { token } = await freshAccess(sub.id);
    const found = breakNow(await getWorkoutDates(token), sub, now);
    if (!found) return "quiet";
    const step = nextStep(found, sub);
    // Se apunta antes de enviar: es mejor perder un correo que mandarlo dos veces.
    await sql`update alerts set sent_for = ${step.sentFor}, sent_level = ${step.sentLevel} where id = ${sub.id}`;
    if (!step.send) return "quiet";
    try {
      await sendMail(sub, { kind: "break", level: found.level as 1 | 2, days: found.days });
    } catch (error) {
      await sql`update alerts set sent_for = ${sub.sentFor}, sent_level = ${sub.sentLevel} where id = ${sub.id}`;
      throw error;
    }
    return "sent";
  } catch (error) {
    if (error instanceof LostError) {
      await sendMail(sub, { kind: "lost" }).catch((e: Error) => console.error("Aviso sin enviar:", e.message));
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
  await sql`delete from alerts where not confirmed and created_at < now() - interval '30 days'`;
  // Con 20 horas de margen, llamar dos veces el mismo día no repite el trabajo.
  const rows = await sql`
    select id from alerts where confirmed and refresh_token is not null
      and (checked_at is null or checked_at < ${new Date(now - 20 * 3_600_000)})
    order by checked_at nulls first limit 500`;
  const totals: Record<Outcome, number> = { quiet: 0, sent: 0, lost: 0, failed: 0 };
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
