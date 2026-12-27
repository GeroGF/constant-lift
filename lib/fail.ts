import { NextResponse } from "next/server";
import { HevyError } from "./hevy";

export const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Por qué Hevy no ha guardado una rutina, en una palabra que la página sabe explicar. */
export function saveFailed(error: unknown) {
  console.error("No se pudo guardar la sesión:", (error as Error).message);
  if (error instanceof HevyError) {
    if (error.status === 401) return fail("expired", 401);
    if (error.code === "routine-limit-exceeded") return fail("limit", 409);
    if (error.status === 403) return fail("scope", 403);
  }
  return fail("hevy", 502);
}
