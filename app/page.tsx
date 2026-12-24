import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { routineStatus, type RoutineStatus } from "@/lib/adherence";
import { getExerciseTemplates, getRoutines, getWorkouts, HevyError, type HevyWorkout } from "@/lib/hevy";
import { assistedIds, recentDistinct } from "@/lib/comeback";
import { muscleStatus, workoutKinds, type Kind, type MuscleStatus } from "@/lib/muscles";
import { daysSince, getRhythm, pastBreaks, weeklyPace } from "@/lib/rhythm";
import { COOKIES } from "@/lib/session";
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

  const now = Date.now();

  // Si fallan los ejercicios, el resto de la página sigue funcionando.
  let muscles: MuscleStatus[] | null = null;
  let assisted: string[] = [];
  let kinds: Record<string, Kind> = {};
  try {
    const templates = await getExerciseTemplates(access);
    muscles = muscleStatus(workouts, templates, now);
    assisted = [...assistedIds(templates)];
    kinds = workoutKinds(workouts, templates);
  } catch (e) {
    console.error("No se pudieron leer los ejercicios:", (e as Error).message);
  }

  let routines: RoutineStatus[] | null = null;
  try {
    routines = routineStatus(workouts, await getRoutines(access), jar.get(COOKIES.routine)?.value, now);
  } catch (e) {
    console.error("No se pudieron leer las rutinas:", (e as Error).message);
  }

  const username = jar.get(COOKIES.username)?.value;
  const dates = workouts.map((w) => w.start_time);
  const days = dates[0] ? daysSince(dates[0], now) : null;
  const pace = weeklyPace(dates);
  const rhythm = getRhythm(dates);
  // Un parón en marcha se marca igual que los pasados, hasta hoy.
  const gaps: { from: string; to: string; alertDay: number }[] = pastBreaks(dates);
  if (rhythm && days !== null && days >= rhythm.limit) {
    gaps.push({ from: dates[0], to: new Date(now).toISOString(), alertDay: rhythm.limit });
  }

  return (
    <main>
      <Header username={username} connected />
      {days === null ? (
        <NoWorkouts />
      ) : (
        <Dashboard
          username={username ?? ""}
          now={now}
          days={days}
          limit={rhythm?.limit ?? null}
          pace={pace}
          usual={pace === null ? null : Math.max(1, Math.round(pace))}
          gaps={gaps}
          workouts={workouts.map(slim)}
          kinds={kinds}
          routines={routines}
          muscles={muscles}
          comeback={muscles === null ? [] : recentDistinct(workouts).map(slim)}
          assisted={assisted}
        />
      )}
    </main>
  );
}

/** Solo lo que se enseña: el resto de datos de Hevy no sale del servidor. */
function slim(w: HevyWorkout): HevyWorkout {
  return {
    id: w.id,
    title: w.title,
    start_time: w.start_time,
    end_time: w.end_time,
    exercises: w.exercises.map((e) => ({
      title: e.title,
      exercise_template_id: e.exercise_template_id,
      superset_id: e.superset_id,
      sets: e.sets.map(({ type, weight_kg, reps, distance_meters, duration_seconds }) => ({ type, weight_kg, reps, distance_meters, duration_seconds })),
    })),
  };
}
