import { NextResponse, type NextRequest } from "next/server";
import { getWorkoutTimes, HevyError } from "@/lib/hevy";
import { COOKIES } from "@/lib/session";

/** Los últimos entrenos que hay en Hevy, para saber si la página se ha quedado atrás. */
export async function GET(request: NextRequest) {
  const token = request.cookies.get(COOKIES.access)?.value;
  if (!token) return NextResponse.json({ error: "expired" }, { status: 401 });
  try {
    return NextResponse.json({ ids: (await getWorkoutTimes(token, 1)).map((w) => w.id) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: "hevy" }, { status: error instanceof HevyError && error.status === 401 ? 401 : 502 });
  }
}
