import { NextResponse } from "next/server";
import { same } from "@/lib/alerts/crypto";
import { runDaily } from "@/lib/alerts/daily";
import { alertsEnabled } from "@/lib/alerts/store";

export const maxDuration = 60;

// Vercel la llama una vez al día (ver vercel.json) y se identifica con CRON_SECRET.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || !same(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!alertsEnabled()) return NextResponse.json({ error: "not configured" }, { status: 503 });
  const totals = await runDaily();
  console.log("Avisos de hoy:", JSON.stringify(totals));
  return NextResponse.json(totals);
}
