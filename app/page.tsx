import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { pushKeys } from "@/lib/alerts/push";
import { alertsEnabled, findByCookie, mailEnabled } from "@/lib/alerts/store";
import { getExerciseTemplates, getRoutines, getWorkouts, HevyError, type HevyWorkout } from "@/lib/hevy";
import { isOpen } from "@/lib/open";
import { COOKIES } from "@/lib/session";
import { buildView } from "@/lib/view";
import type { AlertsState } from "./alerts";
import { Dashboard, type Saved } from "./dashboard";
import { Footer, Header, Landing, NoWorkouts, type ErrorCode } from "./shell";

const ERRORS: ErrorCode[] = ["config", "state", "denied", "token", "expired"];

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string; open?: string }> }) {
  const jar = await cookies();
  const { error, open } = await searchParams;
  const access = jar.get(COOKIES.access)?.value;

  if (!access) {
    if ((jar.has(COOKIES.refresh) || jar.has(COOKIES.alerts)) && !error) {
      redirect(`/api/auth/hevy/refresh${isOpen(open) ? `?open=${open}` : ""}`);
    }
    return <Landing error={ERRORS.find((e) => e === error)} />;
  }

  let workouts: HevyWorkout[];
  try {
    workouts = await getWorkouts(access);
  } catch (e) {
    const expired = e instanceof HevyError && e.status === 401;
    if (expired) return <Landing error="expired" />;
    console.error("No se pudieron leer los entrenos:", (e as Error).message);
    return <Landing error="down" />;
  }

  // Si fallan los ejercicios o las rutinas, el resto de la página sigue funcionando.
  const [templates, routines] = await Promise.all([
    getExerciseTemplates(access).catch((e: Error) => (console.error("No se pudieron leer los ejercicios:", e.message), null)),
    getRoutines(access).catch((e: Error) => (console.error("No se pudieron leer las rutinas:", e.message), null)),
  ]);
  const username = jar.get(COOKIES.username)?.value;
  const view = buildView(workouts, templates, routines, jar.get(COOKIES.routine)?.value, Date.now());

  // Si la base de datos falla, la página se ve igual pero sin los avisos.
  let alerts: AlertsState | undefined;
  let saved: Saved | undefined;
  if (alertsEnabled()) {
    try {
      const base = { push: false, publicKey: pushKeys().publicKey, mail: mailEnabled() };
      const sub = await findByCookie(jar.get(COOKIES.alerts)?.value);
      alerts = sub ? { ...base, push: sub.push !== null, email: sub.email, confirmed: sub.confirmed, pausedUntil: sub.pausedUntil?.toISOString() ?? null } : base;
      if (sub) saved = { marks: sub.marks, phase: sub.phase, injured: sub.injured };
    } catch (e) {
      console.error("No se pudieron leer los avisos:", (e as Error).message);
    }
  }

  return (
    <main>
      <Header username={username} connected />
      {view ? <Dashboard username={username ?? ""} alerts={alerts} saved={saved} open={isOpen(open) ? open : undefined} {...view} /> : <NoWorkouts />}
      <Footer />
    </main>
  );
}
