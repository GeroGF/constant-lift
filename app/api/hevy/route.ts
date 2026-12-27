import { createHmac } from "node:crypto";
import { after, NextResponse } from "next/server";
import { cheer } from "@/lib/alerts/cheer";
import { same } from "@/lib/alerts/crypto";
import { alertsEnabled } from "@/lib/alerts/store";
import { getConfig } from "@/lib/hevy";

export const maxDuration = 60;

/** Hevy llama aquí cuando alguien conectado guarda un entreno. Va firmado con el Client Secret. */
export async function POST(request: Request) {
  const secret = getConfig()?.clientSecret;
  if (!secret || Number(request.headers.get("content-length") ?? 0) > 10_000) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const raw = await request.text();
  const signed = `sha256=${createHmac("sha256", secret).update(raw).digest("hex")}`;
  if (!same(request.headers.get("hevy-signature") ?? "", signed)) return NextResponse.json({ error: "signature" }, { status: 401 });

  let event: { type?: unknown; workoutId?: unknown; userId?: unknown } | null = null;
  try {
    event = JSON.parse(raw);
  } catch {}
  const { type, workoutId, userId } = event ?? {};
  // Hevy espera la respuesta como mucho cinco segundos: el aviso se manda después de contestar.
  if (alertsEnabled() && type === "workout.created" && typeof workoutId === "string" && typeof userId === "string") {
    after(() => cheer(userId, workoutId).catch((error: Error) => console.error("Felicitación fallida:", error.message)));
  }
  return NextResponse.json({ ok: true });
}
