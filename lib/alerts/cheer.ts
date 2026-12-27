import { getWorkoutTimes } from "../hevy";
import { db } from "./db";
import { weekSoFar } from "./decide";
import { GoneError, sendPush } from "./push";
import { dropPush, findById, freshAccess } from "./store";

/** Un entreno apuntado con más retraso ya no se felicita. */
const RECENT = 24 * 3_600_000;

/** «¡Buen trabajo!», en cada dispositivo con avisos de quien acaba de guardar un entreno. */
export async function cheer(hevyUser: string, workout: string, now = Date.now()) {
  const sql = await db();
  const rows = await sql`
    select id from alerts where hevy_user = ${hevyUser} and push is not null and refresh_token is not null
      and (paused_until is null or paused_until < ${new Date(now)}) limit 5`;
  for (const { id } of rows) {
    try {
      const { token } = await freshAccess(id);
      const workouts = await getWorkoutTimes(token);
      // El número de usuario viene de una cookie: el entreno tiene que estar de verdad en su cuenta.
      const saved = workouts.find((w) => w.id === workout);
      if (!saved || now - Date.parse(saved.start) > RECENT) continue;
      // Hevy puede avisar varias veces del mismo entreno.
      const [first] = await sql`update alerts set cheered = ${workout} where id = ${id} and cheered is distinct from ${workout} returning id`;
      const sub = first && (await findById(id));
      if (!sub?.push) continue;
      await sendPush({ ...sub, push: sub.push }, { kind: "cheer", week: weekSoFar(workouts.map((w) => w.start), sub, now), injured: sub.injured });
    } catch (error) {
      if (error instanceof GoneError) await dropPush(id);
      else console.error("Felicitación sin enviar:", (error as Error).message);
    }
  }
}
