import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { routineStatus, weeklyAttendance, type RoutineStatus } from "@/lib/adherence";
import { getExerciseTemplates, getRoutines, getWorkouts, HevyError, type HevyWorkout } from "@/lib/hevy";
import { assistedIds, recentDistinct } from "@/lib/comeback";
import { muscleStatus, type MuscleStatus } from "@/lib/muscles";
import { daysSince, getRhythm, pastBreaks, weeklyPace } from "@/lib/rhythm";
import { COOKIES } from "@/lib/session";
import { WhatIf } from "./what-if";

const ERRORS: Record<string, string> = {
  config: "The server is missing its Hevy settings. Check the .env file and restart.",
  state: "That sign-in link expired. Try connecting again.",
  denied: "Hevy wasn't connected. You can try again whenever you like.",
  token: "Hevy didn't accept the connection. Try again in a moment.",
  expired: "Your session ended. Connect Hevy again to continue.",
};

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const date = (iso: string) => <time dateTime={iso}>{dateFormat.format(new Date(iso))}</time>;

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
  try {
    const templates = await getExerciseTemplates(access);
    muscles = muscleStatus(workouts, templates, now);
    assisted = [...assistedIds(templates)];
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
  const breaks = pastBreaks(dates);
  const weekly = weeklyAttendance(dates, now);

  return (
    <main>
      <header>
        <strong className="brand">Constant Lift</strong>
        <form action="/api/auth/hevy/logout" method="post">
          <button className="quiet">Disconnect{username ? ` ${username}` : ""}</button>
        </form>
      </header>

      {days === null ? (
        <h1>No workouts in Hevy yet. Log one and come back.</h1>
      ) : (
        <>
          <h1>
            {!rhythm
              ? "Still learning your rhythm."
              : days >= rhythm.limit
                ? `${plural(days, "day")} off. That's longer than usual for you.`
                : "You're in your normal rhythm."}
          </h1>
          <p className="lead">
            {days === 0 ? "You trained in the last 24 hours." : `Your last workout was ${plural(days, "day")} ago.`}{" "}
            {rhythm && pace
              ? `You usually train about ${pace.toFixed(1)} times a week, so we'd check in after ${plural(rhythm.limit, "day")} off.`
              : "We need at least four weeks of regular workouts before we can tell a rest from a break."}
          </p>

          {rhythm && (
            <WhatIf
              now={now}
              daysOff={days}
              limit={rhythm.limit}
              muscles={(muscles ?? []).map(({ name, days, limit }) => ({ name, days, limit }))}
              workouts={muscles === null ? [] : recentDistinct(workouts)}
              assisted={assisted}
            />
          )}

          <h2>Are you showing up?</h2>
          {weekly === null ? (
            <p className="muted">We'll compare your weeks once we know your normal pace.</p>
          ) : (
            <ul>
              {weekly.weeks.map((w, i) => (
                <li key={w.from}>
                  <span>{i === 0 ? "Last 7 days" : i === 1 ? "The 7 days before" : `${i} weeks before`}</span>
                  <span className="muted">{date(w.from)} to {date(w.to)}</span>
                  <span className={w.done < weekly.usual ? "overdue" : "muted"}>
                    {w.done} of your usual {weekly.usual}
                    {w.done < weekly.usual && `, ${weekly.usual - w.done} missed`}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <h2>Are you following your routines?</h2>
          {routines === null ? (
            <p className="muted">We couldn't read your routines from Hevy. Reload to try again.</p>
          ) : routines.length === 0 ? (
            <p className="muted">None of your recent workouts started from a saved routine. Start them from a routine in Hevy and they'll show up here.</p>
          ) : (
            <ul>
              {routines.map((r) => (
                <li key={r.id}>
                  <span>{r.title}</span>
                  <span className="muted">
                    Last time: {r.setsDone} of {r.setsPlanned} sets
                    {r.skipped.length > 0 && `. Not done: ${r.skipped.join(", ")}`}
                  </span>
                  <span className={r.overdue ? "overdue" : "muted"}>
                    {r.days === 0 ? "last 24 hours" : `${plural(r.days, "day")} ago`}
                    {r.overdue && ", overdue"}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <h2>Your muscles</h2>
          {muscles === null ? (
            <p className="muted">We couldn't read your exercises from Hevy. Reload to try again.</p>
          ) : muscles.length === 0 ? (
            <p className="muted">Nothing here yet. Muscles appear once you've trained them regularly for four weeks.</p>
          ) : (
            <ul>
              {muscles.map((m) => (
                <li key={m.name}>
                  <span>{m.name}</span>
                  <span className="muted">usually every {plural(Math.max(1, Math.round(m.usualGap)), "day")}</span>
                  <span className={m.overdue ? "overdue" : "muted"}>
                    {m.days === 0 ? "last 24 hours" : `${plural(m.days, "day")} ago`}
                    {m.overdue && ", overdue"}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <h2>When we would have checked in</h2>
          {breaks.length === 0 ? (
            <p className="muted">
              {rhythm ? "Never, since we've had enough workouts to know your rhythm." : "We'll test this on your past breaks once we know your rhythm."}
            </p>
          ) : (
            <ul>
              {breaks.slice(0, 8).map((b) => (
                <li key={b.from}>
                  <span>{plural(b.days, "day")} off</span>
                  <span className="muted">{date(b.from)} to {date(b.to)}</span>
                  <span className="muted">check-in on day {b.alertDay}</span>
                </li>
              ))}
            </ul>
          )}

          <h2>Recent workouts</h2>
          <ul>
            {workouts.slice(0, 5).map((w) => (
              <li key={w.id}>
                <span>{w.title}</span>
                <span className="muted">
                  {plural(w.exercises.length, "exercise")}, {plural(w.exercises.reduce((n, x) => n + x.sets.length, 0), "set")}
                </span>
                {date(w.start_time)}
              </li>
            ))}
          </ul>
          <p className="muted">Based on {plural(workouts.length, "workout")} from Hevy.</p>
        </>
      )}
    </main>
  );
}

function Landing({ message }: { message?: string }) {
  return (
    <main>
      <header>
        <strong className="brand">Constant Lift</strong>
      </header>
      {message && <p className="notice" role="alert">{message}</p>}
      <h1>Don't drop it.</h1>
      <p className="lead">Constant Lift reads your Hevy history, tells you if you're keeping up with your routines and notices when you start missing sessions.</p>
      <a className="button" href="/api/auth/hevy/login">Connect with Hevy</a>
      <p className="muted">An independent companion for Hevy. Not affiliated with or endorsed by Hevy.</p>
    </main>
  );
}
