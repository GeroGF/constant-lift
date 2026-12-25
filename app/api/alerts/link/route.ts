import { NextResponse, type NextRequest } from "next/server";
import { readLink } from "@/lib/alerts/crypto";
import { alertsEnabled, confirm, planned, remove } from "@/lib/alerts/store";

const ACTIONS = { confirm, planned, stop: async (id: string) => (await remove(id), true) };

/**
 * Lo que se pulsa desde un correo. Solo responde a POST: los antivirus abren los
 * enlaces por su cuenta y, si bastara con visitarlos, darían de baja a la gente.
 */
export async function POST(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const act = params.get("do") ?? "";
  if (!alertsEnabled() || !Object.hasOwn(ACTIONS, act)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const id = readLink(params.get("t"));
  if (!id) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const ok = await ACTIONS[act as keyof typeof ACTIONS](id);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
