import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getExerciseTemplates, getRoutines, getWorkouts, HevyError, type HevyWorkout } from "@/lib/hevy";
import { COOKIES } from "@/lib/session";
import { buildView } from "@/lib/view";
import { Dashboard } from "./dashboard";
import { Header, Landing, NoWorkouts, type ErrorCode } from "./shell";

const ERRORS: ErrorCode[] = ["config", "state", "denied", "token", "expired"];

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const jar = await cookies();
  const { error } = await searchParams;
  const access = jar.get(COOKIES.access)?.value;

  if (!access) {
    if (jar.has(COOKIES.refresh) && !error) redirect("/api/auth/hevy/refresh");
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

  return (
    <main>
      <Header username={username} connected />
      {view ? <Dashboard username={username ?? ""} {...view} /> : <NoWorkouts />}
    </main>
  );
}
