import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getWorkouts, HevyError, type HevyWorkout } from "@/lib/hevy";
import { daysSince, weeklyPace } from "@/lib/rhythm";
import { COOKIES } from "@/lib/session";

const ERRORS: Record<string, string> = {
  config: "The server is missing its Hevy settings. Check the .env file and restart.",
  state: "That sign-in link expired. Try connecting again.",
  denied: "Hevy wasn't connected. You can try again whenever you like.",
  token: "Hevy didn't accept the connection. Try again in a moment.",
  expired: "Your session ended. Connect Hevy again to continue.",
};

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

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

  const username = jar.get(COOKIES.username)?.value;
  const days = workouts[0] ? daysSince(workouts[0].start_time) : null;
  const pace = weeklyPace(workouts.map((w) => w.start_time));

  return (
    <main>
      <header>
        <strong className="brand">Comeback</strong>
        <form action="/api/auth/hevy/logout" method="post">
          <button className="quiet">Disconnect{username ? ` ${username}` : ""}</button>
        </form>
      </header>

      {days === null ? (
        <h1>No workouts in Hevy yet. Log one and come back.</h1>
      ) : (
        <>
          <h1>
            {days === 0 ? "You trained in the last 24 hours." : `${days} ${days === 1 ? "day" : "days"} since your last workout.`}
          </h1>
          <p className="lead">
            {pace
              ? `Your normal pace is about ${pace.toFixed(1)} workouts a week.`
              : "We need about four weeks of workouts to learn your normal pace."}
          </p>
          <h2>Recent workouts</h2>
          <ul>
            {workouts.slice(0, 15).map((w) => (
              <li key={w.id}>
                <span>{w.title}</span>
                <span className="muted">
                  {w.exercises.length} exercises, {w.exercises.reduce((n, x) => n + x.sets.length, 0)} sets
                </span>
                <time dateTime={w.start_time}>{dateFormat.format(new Date(w.start_time))}</time>
              </li>
            ))}
          </ul>
          <p className="muted">{workouts.length} workouts read from Hevy.</p>
        </>
      )}
    </main>
  );
}

function Landing({ message }: { message?: string }) {
  return (
    <main>
      <header>
        <strong className="brand">Comeback</strong>
      </header>
      {message && <p className="notice" role="alert">{message}</p>}
      <h1>Missed a few sessions? Coming back should be the easy part.</h1>
      <p className="lead">Comeback reads your Hevy history, learns your normal pace and notices when you drift from it.</p>
      <a className="button" href="/api/auth/hevy/login">Connect with Hevy</a>
      <p className="muted">An independent companion for Hevy. Not affiliated with or endorsed by Hevy.</p>
    </main>
  );
}
