import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { pushKeys } from "@/lib/alerts/push";
import { alertsEnabled, findByCookie, mailEnabled } from "@/lib/alerts/store";
import { getExerciseTemplates, getWorkouts, HevyError, type HevyWorkout } from "@/lib/hevy";
import { isOpen } from "@/lib/open";
import { COOKIES } from "@/lib/session";
import { buildView } from "@/lib/view";
import type { AlertsState } from "./alerts";
import { Dashboard, type Saved } from "./dashboard";
import { Fresh } from "./fresh";
import type { InHevy } from "./session";
import { Footer, Header, Landing, NoWorkouts, type ErrorCode } from "./shell";

const ERRORS: ErrorCode[] = ["config", "state", "denied", "token", "expired", "down"];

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

  // Si fallan los ejercicios, el resto de la página sigue funcionando.
  const templates = await getExerciseTemplates(access).catch((e: Error) => (console.error("No se pudieron leer los ejercicios:", e.message), null));
  const username = jar.get(COOKIES.username)?.value;
  const now = Date.now();
  const view = buildView(workouts, templates, now);

  // Si la base de datos falla, la página se ve igual pero sin los avisos.
  let alerts: AlertsState | undefined;
  let saved: Saved | undefined;
  let easy: InHevy | undefined;
  if (alertsEnabled()) {
    try {
      const base = { push: false, publicKey: pushKeys().publicKey, mail: mailEnabled() };
      const sub = await findByCookie(jar.get(COOKIES.alerts)?.value);
      alerts = sub ? { ...base, push: sub.push !== null, email: sub.email, confirmed: sub.confirmed, pausedUntil: sub.pausedUntil?.toISOString() ?? null, ready: sub.ready, readyProblem: sub.readyProblem } : base;
      // En cuanto entrena, lo guardado para el parón anterior deja de contar.
      if (sub?.easy && sub.easy.after === workouts[0]?.start_time) easy = { workout: sub.easy.workout, cut: sub.easy.cut, unit: sub.easy.unit, title: sub.easy.title };
      // Sin un canal activo, los cambios ya no llegan al servidor: manda lo de este navegador.
      if (sub && (sub.push || sub.email)) saved = { marks: sub.marks, phase: sub.phase, injured: sub.injured, note: sub.note ?? null, start: sub.start ?? null };
    } catch (e) {
      console.error("No se pudieron leer los avisos:", (e as Error).message);
    }
  }

  return (
    <main>
      <Header username={username} connected help={view !== null} />
      {view ? <Dashboard username={username ?? ""} alerts={alerts} saved={saved} easy={easy} open={isOpen(open) ? open : undefined} {...view} /> : <NoWorkouts />}
      <Fresh known={workouts.map((w) => w.id)} now={now} />
      <Footer />
    </main>
  );
}
