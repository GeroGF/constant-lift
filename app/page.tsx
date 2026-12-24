import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { routineStatus, type RoutineStatus } from "@/lib/adherence";
import { getExerciseTemplates, getRoutines, getWorkouts, HevyError, type HevyWorkout } from "@/lib/hevy";
import { assistedIds, recentDistinct } from "@/lib/comeback";
import { muscleStatus, workoutKinds, type Kind, type MuscleStatus } from "@/lib/muscles";
import { daysSince, getRhythm, pastBreaks, weeklyPace } from "@/lib/rhythm";
import { COOKIES } from "@/lib/session";
import { Dashboard } from "./dashboard";
import { Mascot } from "./mascot";
import { ThemeToggle } from "./theme";

const ERRORS: Record<string, string> = {
  config: "The server is missing its Hevy settings. Check the .env file and restart.",
  state: "That sign-in link expired. Try connecting again.",
  denied: "Hevy wasn't connected. You can try again whenever you like.",
  token: "Hevy didn't accept the connection. Try again in a moment.",
  expired: "Your session ended. Connect Hevy again to continue.",
};

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const jar = await cookies();
  const { error } = await searchParams;
  const access = jar.get(COOKIES.access)?.value;

  if (!access) {
    if (jar.has(COOKIES.refresh) && !error) redirect("/api/auth/hevy/refresh");
    return <Landing message={error ? ERRORS[error] : undefined} />;
  }

  let workouts: HevyWorkout[];
  try {
    workouts = await getWorkouts(access);
  } catch (e) {
    const expired = e instanceof HevyError && e.status === 401;
    if (expired) return <Landing message={ERRORS.expired} />;
    console.error("No se pudieron leer los entrenos:", (e as Error).message);
    return <Landing message="Hevy isn't answering right now. Reload in a minute." />;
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
        <section className="scene">
          <div className="says">
            <h1>No workouts yet.</h1>
            <p>Log your first one in Hevy, then reload this page.</p>
          </div>
          <Mascot />
        </section>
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

function Header({ username, connected = false }: { username?: string; connected?: boolean }) {
  return (
    <header className="top">
      <div className="brand">
        <img className="face" src="/face.png" alt="" width="48" height="48" />
        <img className="wordmark" src="/wordmark.png" alt="Constant Lift" width="900" height="156" />
      </div>
      <ThemeToggle />
      {connected && (
        <form action="/api/auth/hevy/logout" method="post">
          <button className="quiet">Disconnect{username && <span className="username"> {username}</span>}</button>
        </form>
      )}
    </header>
  );
}

function Landing({ message }: { message?: string }) {
  return (
    <div className="gym">
      <img className="gym-photo" src="/gym.webp" alt="" width="1672" height="941" />
      <main>
        <Header />
        {message && <p className="notice" role="alert">{message}</p>}
        <section className="landing">
          <div className="says">
            <h1>Don't drop it.</h1>
            <p>Constant Lift reads your Hevy history, shows if you're keeping up with your routines, and notices when you start missing sessions.</p>
            <a className="button" href="/api/auth/hevy/login">Connect with Hevy</a>
          </div>
          <Mascot />
        </section>
        <p className="disclaimer">An independent companion for Hevy. Not affiliated with or endorsed by Hevy.</p>
      </main>
    </div>
  );
}
