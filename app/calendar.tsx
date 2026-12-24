"use client";

import { useMemo, useState } from "react";
import { dayKey, gapDays, monthGrid, monthKey, monthsBetween } from "@/lib/calendar";
import { showWeight, type Unit } from "@/lib/comeback";
import type { HevySet, HevyWorkout } from "@/lib/hevy";
import type { Kind } from "@/lib/muscles";
import { emptyRun, markHoliday, REASONS, setMarks, weekTarget, type Marks, type Reason } from "@/lib/marks";
import { UnitToggle } from "./unit";

export const KINDS: Record<Kind, string> = { push: "Push", pull: "Pull", legs: "Legs", mixed: "Mixed" };
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthFormat = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });
const dayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });
const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const monthDate = (key: string) => new Date(Number(key.slice(0, 4)), Number(key.slice(5)) - 1, 1);

type Props = {
  now: number;
  workouts: HevyWorkout[];
  kinds: Record<string, Kind>;
  usual: number | null;
  gaps: { from: string; to: string; alertDay: number }[];
  unit: Unit;
  onUnit: (unit: Unit) => void;
  marks: Marks;
  onMarks: (marks: Marks) => void;
  /** Entrenos que se pedían en una semana concreta. */
  targetOf: (monday: string, sunday: string) => number;
};

export function Calendar({ now, workouts, kinds, usual, gaps, unit, onUnit, marks, onMarks, targetOf }: Props) {
  const today = new Date(now);
  const todayKey = dayKey(today);
  const byDay = useMemo(() => {
    const map = new Map<string, HevyWorkout[]>();
    for (const w of [...workouts].reverse()) {
      const key = dayKey(new Date(w.start_time));
      map.set(key, [...(map.get(key) ?? []), w]);
    }
    return map;
  }, [workouts]);
  const missed = useMemo(
    () => new Set(gaps.flatMap((g) => gapDays(new Date(g.from), new Date(g.to), g.alertDay))),
    [gaps],
  );
  const firstDay = new Date(workouts[workouts.length - 1].start_time);
  const months = monthsBetween(firstDay, today);

  const [month, setMonth] = useState(monthKey(today));
  const [selected, setSelected] = useState(byDay.has(todayKey) ? todayKey : dayKey(new Date(workouts[0].start_time)));

  function goTo(next: string) {
    setMonth(next);
    // Al cambiar de mes se abre su último entreno, para no dejar el detalle vacío.
    const latest = [...byDay.keys()].filter((k) => k.startsWith(next)).sort().pop();
    setSelected(latest ?? `${next}-01`);
  }

  const index = months.indexOf(month);
  const weeks = monthGrid(month);
  const inMonth = [...byDay].filter(([k]) => k.startsWith(month)).reduce((n, [, list]) => n + list.length, 0);

  return (
    <div className="calendar-layout">
      <section className="card calendar" aria-label="Workout calendar">
        <div className="month-bar">
          <button className="icon" aria-label="Previous month" disabled={index >= months.length - 1} onClick={() => goTo(months[index + 1])}>
            <Arrow left />
          </button>
          <select aria-label="Month" value={month} onChange={(e) => goTo(e.target.value)}>
            {months.map((m) => (
              <option key={m} value={m}>{monthFormat.format(monthDate(m))}</option>
            ))}
          </select>
          <button className="icon" aria-label="Next month" disabled={index <= 0} onClick={() => goTo(months[index - 1])}>
            <Arrow />
          </button>
          <span className="month-count">{inMonth} {inMonth === 1 ? "workout" : "workouts"}</span>
        </div>

        <div className="grid" key={month}>
          {WEEKDAYS.map((d) => <span key={d} className="weekday" aria-hidden="true">{d}</span>)}
          <span className="weekday" aria-hidden="true">Week</span>
          {weeks.map((week) => {
            const done = week.reduce((n, d) => n + (byDay.get(d.key)?.length ?? 0), 0);
            const explained = week.filter((d) => marks[d.key] && !byDay.has(d.key));
            const unlogged = explained.filter((d) => marks[d.key] === "trained").length;
            const target = usual === null ? null : weekTarget(targetOf(week[0].key, week[6].key), explained.length - unlogged);
            const over = week[6].key < todayKey;
            // La primera semana está a medias y no se puede juzgar.
            const judged = over && week[0].key > dayKey(firstDay);
            const future = week[0].key > todayKey;
            return [
              ...week.map((d) => {
                const list = byDay.get(d.key) ?? [];
                const kind = list.length ? (kinds[list[list.length - 1].id] ?? "mixed") : undefined;
                const mark = list.length ? undefined : marks[d.key];
                const long = missed.has(d.key) && !list.length && !mark;
                const label = [
                  dayFormat.format(d.date),
                  list.length ? list.map((w) => w.title).join(" and ") : mark ? REASONS[mark] : long ? "longer break" : "no workout",
                ].join(", ");
                return (
                  <button
                    key={d.key}
                    className="day"
                    data-kind={kind}
                    data-missed={long ? "" : undefined}
                    data-mark={mark}
                    data-outside={d.inMonth ? undefined : ""}
                    aria-label={label}
                    aria-pressed={selected === d.key}
                    aria-current={d.key === todayKey ? "date" : undefined}
                    disabled={d.key > todayKey && !mark}
                    onClick={() => {
                      setSelected(d.key);
                      if (!d.inMonth && months.includes(d.key.slice(0, 7))) setMonth(d.key.slice(0, 7));
                    }}
                  >
                    <span className="disc">{d.date.getDate()}</span>
                    {list.length > 1 && <small>{list.length}</small>}
                    {mark && <small><MarkIcon reason={mark} /></small>}
                  </button>
                );
              }),
              <Plates key={`${week[0].key}-w`} loaded={week.flatMap((d) => (byDay.get(d.key) ?? []).map((w) => kinds[w.id] ?? "mixed")).concat(Array<Kind>(unlogged).fill("mixed"))} done={done + unlogged} usual={target} judged={judged} hidden={future || week[6].key < dayKey(firstDay)} />,
            ];
          })}
        </div>

        <ul className="legend">
          {(Object.keys(KINDS) as Kind[]).filter((k) => workouts.some((w) => (kinds[w.id] ?? "mixed") === k)).map((k) => <li key={k}><i data-kind={k} />{KINDS[k]}</li>)}
          {missed.size > 0 && <li><i data-missed="" />Longer break</li>}
        </ul>
        {usual !== null && <p className="hint">Every workout loads a plate on that week's bar. {usual === 0 ? "No workouts asked right now." : `You're aiming for ${usual} a week.`}</p>}
      </section>

      <DayDetail
        dayId={selected}
        workouts={byDay.get(selected) ?? []}
        kinds={kinds}
        missed={missed.has(selected)}
        today={todayKey}
        run={emptyRun(selected, new Set(byDay.keys()), dayKey(firstDay), todayKey)}
        marks={marks}
        onMarks={onMarks}
        unit={unit}
        onUnit={onUnit}
      />
    </div>
  );
}

function Plates({ loaded, done, usual, judged, hidden }: { loaded: Kind[]; done: number; usual: number | null; judged: boolean; hidden: boolean }) {
  if (hidden) return <span />;
  if (usual === 0 && done === 0) return <span className="plates"><span className="count">Off</span></span>;
  const total = Math.min(Math.max(done, usual ?? 0), 7);
  const short = judged && usual !== null && done < usual;
  return (
    <span className="plates" data-short={short ? "" : undefined} role="img" aria-label={usual === null ? `${done} workouts this week` : `${done} of your usual ${usual} this week`}>
      <span className="sleeve">
        {Array.from({ length: total }, (_, i) => <i key={i} data-kind={loaded[i]} />)}
      </span>
      <span className="count">{usual === null ? done : `${done}/${usual}`}</span>
    </span>
  );
}

function DayDetail({ dayId, workouts, kinds, missed, today, run, marks, onMarks, unit, onUnit }: {
  dayId: string; workouts: HevyWorkout[]; kinds: Record<string, Kind>; missed: boolean; today: string;
  run: string[]; marks: Marks; onMarks: (marks: Marks) => void; unit: Unit; onUnit: (unit: Unit) => void;
}) {
  const [y, m, d] = dayId.split("-").map(Number);
  const isToday = dayId === today;
  const mark = marks[dayId];
  const openEnded = run.at(-1) === today || dayId > today;
  const tomorrow = new Date(y, m - 1, d + 1);
  let back = tomorrow;
  while (marks[dayKey(back)] === "holiday") back = new Date(back.getFullYear(), back.getMonth(), back.getDate() + 1);
  return (
    <section className="day-detail" aria-live="polite">
      <div className="row">
        <h2>{isToday ? "Today" : dayFormat.format(new Date(y, m - 1, d))}</h2>
        {workouts.length > 0 && <UnitToggle unit={unit} onUnit={onUnit} />}
      </div>
      {workouts.length === 0 && (
        <div className="card pad reasons">
          <p>
            {missed && !mark ? "By this day your break was longer than your normal rest. " : isToday ? "Nothing logged yet. " : "No workout logged. "}
            Hevy can't tell a planned rest from a skipped day, so you decide.
          </p>
          <div role="group" aria-label="What was this day?">
            {(Object.keys(REASONS) as Reason[]).map((r) => (
              <button key={r} aria-pressed={mark === r} onClick={() => onMarks(setMarks(marks, [dayId], mark === r ? null : r))}>
                <MarkIcon reason={r} />{REASONS[r]}
              </button>
            ))}
          </div>
          {mark && mark !== "trained" && run.length > 1 && run.some((k) => marks[k] !== mark) && (
            <button className="whole" onClick={() => onMarks(setMarks(marks, run, mark))}>
              Use it for the whole break ({run.length} days)
            </button>
          )}
          {mark === "holiday" && openEnded && (
            <label>
              Back to training on
              <input
                type="date"
                min={dayKey(tomorrow)}
                value={dayKey(back)}
                onChange={(e) => e.target.value > dayId && onMarks(markHoliday(marks, dayId, e.target.value))}
              />
            </label>
          )}
        </div>
      )}
      {workouts.map((w) => <Workout key={w.id} workout={w} kind={kinds[w.id] ?? "mixed"} unit={unit} />)}
    </section>
  );
}

function Workout({ workout, kind, unit }: { workout: HevyWorkout; kind: Kind; unit: Unit }) {
  const start = new Date(workout.start_time);
  const minutes = Math.round((Date.parse(workout.end_time) - start.getTime()) / 60_000);
  const working = workout.exercises.flatMap((e) => e.sets).filter((s) => s.type !== "warmup");
  const volume = working.reduce((n, s) => n + (s.weight_kg ?? 0) * (s.reps ?? 0), 0);
  const total = unit === "lb" ? volume / 0.45359237 : volume;

  return (
    <article className="card workout" data-kind={kind}>
      <header>
        <h3>{workout.title}</h3>
        <dl>
          <div><dt>Started</dt><dd>{timeFormat.format(start)}</dd></div>
          {minutes > 0 && minutes < 600 && <div><dt>Time</dt><dd>{minutes} min</dd></div>}
          <div><dt>Sets</dt><dd>{working.length}</dd></div>
          {total > 0 && <div><dt>Volume</dt><dd>{Math.round(total).toLocaleString("en-GB")} {unit}</dd></div>}
        </dl>
      </header>
      <ul>
        {workout.exercises.map((e, i) => (
          <li key={i}>
            <strong>{e.title}</strong>
            <ol>
              {e.sets.map((s, j) => (
                <li key={j} data-warmup={s.type === "warmup" ? "" : undefined}>
                  {describe(s, unit)}{s.type === "warmup" && <span> warm-up</span>}
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ul>
    </article>
  );
}

function describe(s: HevySet, unit: Unit) {
  const parts = [
    s.weight_kg ? showWeight(s.weight_kg, unit) : null,
    s.reps ? `${s.reps}${s.weight_kg ? "" : " reps"}` : null,
    s.distance_meters ? `${s.distance_meters} m` : null,
    s.duration_seconds ? `${Math.floor(s.duration_seconds / 60)}:${String(Math.round(s.duration_seconds % 60)).padStart(2, "0")}` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" × ") : "Done";
}

const MARK_PATHS: Record<Reason, string> = {
  rest: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z",
  trained: "M5 13l4 4L19 7",
  sick: "M12 5v14M5 12h14",
  holiday: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5",
};

function MarkIcon({ reason }: { reason: Reason }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={MARK_PATHS[reason]} />
    </svg>
  );
}

function Arrow({ left = false }: { left?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={left ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
    </svg>
  );
}

