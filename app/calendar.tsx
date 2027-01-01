"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DISCS_SINCE } from "@/lib/band";
import { dayKey, gapDays, monthGrid, monthKey, monthsBetween } from "@/lib/calendar";
import type { Unit } from "@/lib/comeback";
import type { Format, Messages } from "@/lib/i18n";
import type { HevySet, HevyWorkout } from "@/lib/hevy";
import type { Kind } from "@/lib/muscles";
import type { Group } from "@/lib/next";
import { daysFrom, emptyRun, MAX_TRIP, REASONS, setMarks, setTrip, shiftDay, tripAt, weekTarget, type Marks, type Reason, type Trip } from "@/lib/marks";
import { useLang } from "./lang";
import { More } from "./more";
import { TripCard, TripPlanner } from "./trip";
import { UnitToggle } from "./unit";

export const KINDS: Kind[] = ["push", "pull", "legs", "upper", "full", "core", "mixed"];
const TAPPED = "day-tapped";
const monthDate = (key: string) => new Date(Number(key.slice(0, 4)), Number(key.slice(5)) - 1, 1);

export type Draft = { trip: Trip; previous: Trip | null };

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
  /** Vacaciones que se están eligiendo; `previous` son las que se cambian. */
  draft: Draft | null;
  onDraft: (draft: Draft | null) => void;
  /** Entrenos que se pedían en una semana concreta. */
  targetOf: (monday: string) => number;
  /** Lo que tocaría los próximos días, según cómo entrena. */
  coming: Map<string, Group>;
  /** Otra hoja clavada debajo de las demás. */
  children?: ReactNode;
};

export function Calendar({ now, workouts, kinds, usual, gaps, unit, onUnit, marks: saved, onMarks, draft, onDraft, targetOf, coming, children }: Props) {
  const { t, f } = useLang();
  const c = t.calendar;
  const today = new Date(now);
  const todayKey = dayKey(today);
  // Mientras se eligen las vacaciones, el calendario ya las enseña.
  const marks = useMemo(() => (draft ? setTrip(saved, draft.trip, draft.previous) : saved), [saved, draft]);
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
  // Se puede mirar un año por delante, para apuntar viajes.
  const months = monthsBetween(firstDay, new Date(today.getFullYear(), today.getMonth() + 12, 1));

  const [month, setMonth] = useState(monthKey(today));
  const [selected, setSelected] = useState(byDay.has(todayKey) ? todayKey : dayKey(new Date(workouts[0].start_time)));

  // Al empezar a planear, o al cambiar el primer día, se va a su mes.
  const [shown, setShown] = useState<string | undefined>(undefined);
  if (draft?.trip.from !== shown) {
    setShown(draft?.trip.from);
    if (draft && months.includes(draft.trip.from.slice(0, 7))) setMonth(draft.trip.from.slice(0, 7));
  }

  // Hasta que se toca un día por primera vez, una flecha a rotulador cuenta que se puede.
  const [hint, setHint] = useState(false);
  useEffect(() => {
    try { setHint(localStorage.getItem(TAPPED) === null); } catch {}
  }, []);
  const side = useRef<HTMLDivElement>(null);

  function pickDay(key: string) {
    if (!draft) {
      setSelected(key);
      setHint(false);
      try { localStorage.setItem(TAPPED, "1"); } catch {}
      // En el móvil la nota queda debajo: se baja lo justo para verla.
      requestAnimationFrame(() => {
        const note = side.current?.firstElementChild;
        if (!note || note.getBoundingClientRect().top < side.current!.previousElementSibling!.getBoundingClientRect().bottom - 20) return;
        note.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      });
      return;
    }
    // Planeando: tocar un día posterior pone el último; uno anterior, el primero.
    const { trip } = draft;
    const days = key >= trip.from ? daysFrom(trip.from, key) + 1 : trip.days;
    onDraft({ ...draft, trip: { from: key < trip.from ? key : trip.from, days: Math.min(MAX_TRIP, days) } });
  }

  function goTo(next: string) {
    setMonth(next);
    // Al cambiar de mes se abre su último entreno, para no dejar el detalle vacío.
    const latest = [...byDay.keys()].filter((k) => k.startsWith(next)).sort().pop();
    if (!draft) setSelected(latest ?? `${next}-01`);
  }

  const trip = tripAt(marks, selected);
  const index = months.indexOf(month);
  const weeks = monthGrid(month);
  // Se rodea un día de la última fila, mejor uno con entreno y que no esté ya abierto.
  const row = weeks.at(-1)!.map((d, i) => ({ ...d, column: i + 1 })).filter((d) => d.key <= todayKey && d.key >= dayKey(firstDay));
  const circled = !hint || draft ? undefined : (row.findLast((d) => byDay.has(d.key) && d.key !== selected) ?? row.findLast((d) => d.key !== selected) ?? row.at(-1));
  const inMonth = [...byDay].filter(([k]) => k.startsWith(month)).reduce((n, [, list]) => n + list.length, 0);

  return (
    <div className="calendar-layout board" data-planning={draft ? "" : undefined}>
      <div className="calendar-side">
      <section className="card calendar" aria-label={c.label}>
        <div className="month-bar">
          <button className="icon" aria-label={c.previous} disabled={index >= months.length - 1} onClick={() => goTo(months[index + 1])}>
            <Arrow left />
          </button>
          <select aria-label={c.month} value={month} onChange={(e) => goTo(e.target.value)}>
            {months.map((m) => (
              <option key={m} value={m}>{f.month(monthDate(m))}</option>
            ))}
          </select>
          <button className="icon" aria-label={c.next} disabled={index <= 0} onClick={() => goTo(months[index - 1])}>
            <Arrow />
          </button>
          {month <= monthKey(today) && <span className="month-count">{c.count(inMonth)}</span>}
        </div>

        <div className="grid" key={month}>
          {f.weekdays.map((d) => <span key={d} className="weekday" aria-hidden="true">{d}</span>)}
          <span className="weekday" aria-hidden="true">{c.week}</span>
          {weeks.map((week) => {
            // Como los discos de la cinta: dos entrenos el mismo día cuentan uno.
            const daily = week[0].key >= DISCS_SINCE;
            const done = week.reduce((n, d) => n + (daily ? Number(byDay.has(d.key)) : (byDay.get(d.key)?.length ?? 0)), 0);
            const explained = week.filter((d) => marks[d.key] && !byDay.has(d.key));
            const unlogged = explained.filter((d) => marks[d.key] === "trained").length;
            const target = usual === null ? null : weekTarget(targetOf(week[0].key), explained.length - unlogged);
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
                const next = list.length || mark || draft ? undefined : coming.get(d.key);
                const label = [
                  f.longDay(d.date),
                  list.length ? list.map((w) => w.title).join(", ") : mark ? t.reasons[mark] : next ? t.day.next(t.kinds[next]) : long ? c.longer : c.none,
                ].join(", ");
                return (
                  <button
                    key={d.key}
                    className="day"
                    data-kind={kind}
                    data-next={next}
                    data-missed={long ? "" : undefined}
                    data-mark={mark}
                    data-outside={d.inMonth ? undefined : ""}
                    aria-label={label}
                    aria-pressed={!draft && selected === d.key}
                    aria-current={d.key === todayKey ? "date" : undefined}
                    data-future={d.key > todayKey ? "" : undefined}
                    data-start={mark === "holiday" && marks[shiftDay(d.key, -1)] !== "holiday" ? "" : undefined}
                    data-end={mark === "holiday" && marks[shiftDay(d.key, 1)] !== "holiday" ? "" : undefined}
                    onClick={() => {
                      pickDay(d.key);
                      if (!draft && !d.inMonth && months.includes(d.key.slice(0, 7))) setMonth(d.key.slice(0, 7));
                    }}
                  >
                    <span className="disc">{d.date.getDate()}{circled?.key === d.key && <Ring />}</span>
                    {list.length > 1 && <small>{list.length}</small>}
                    {mark && (mark !== "holiday" || marks[shiftDay(d.key, -1)] !== "holiday") && <small><MarkIcon reason={mark} /></small>}
                  </button>
                );
              }),
              <Plates key={`${week[0].key}-w`} loaded={week.flatMap((d) => (byDay.get(d.key) ?? []).map((w) => kinds[w.id] ?? "mixed")).concat(Array<Kind>(unlogged).fill("mixed"))} done={done + unlogged} usual={target} judged={judged} hidden={future || week[6].key < dayKey(firstDay)} />,
            ];
          })}
          {circled && (
            <p className="tap-day" data-left={circled.column > 4 ? "" : undefined} style={{ gridColumn: circled.column > 4 ? `1 / ${circled.column + 1}` : `${circled.column} / -1` }}>
              <TapArrow /><span>{c.tapDay}</span>
            </p>
          )}
        </div>

        <ul className="legend">
          {KINDS.filter((k) => workouts.some((w) => (kinds[w.id] ?? "mixed") === k)).map((k) => <li key={k}><i data-kind={k} />{t.kinds[k]}</li>)}
          {missed.size > 0 && <li><i data-missed="" />{c.longer}</li>}
          {Object.values(marks).includes("holiday") && <li><i data-holiday="" />{t.reasons.holiday}</li>}
        </ul>
        {draft && <p className="hint">{c.tapLast}</p>}
      </section>
      </div>

      <div className="side" ref={side}>
      {draft ? (
        <TripPlanner
          trip={draft.trip}
          editing={draft.previous !== null}
          today={todayKey}
          onTrip={(trip) => onDraft({ ...draft, trip })}
          onSave={() => {
            onMarks(marks);
            setSelected(draft.trip.from);
            onDraft(null);
          }}
          onCancel={() => onDraft(null)}
        />
      ) : trip && !byDay.has(selected) ? (
        <TripCard
          trip={trip}
          today={todayKey}
          onEdit={() => onDraft({ trip, previous: trip })}
          onRemove={() => onMarks(setTrip(saved, null, trip))}
        />
      ) : <DayDetail
        dayId={selected}
        workouts={byDay.get(selected) ?? []}
        kinds={kinds}
        missed={missed.has(selected)}
        today={todayKey}
        next={marks[selected] ? undefined : coming.get(selected)}
        run={emptyRun(selected, new Set(byDay.keys()), dayKey(firstDay), todayKey)}
        marks={marks}
        onMarks={onMarks}
        unit={unit}
        onUnit={onUnit}
        onHoliday={(days) => onDraft({ trip: { from: selected, days }, previous: null })}
      />}
      </div>
      {children}
    </div>
  );
}

/** El círculo y la flecha a rotulador que invitan a tocar un día. */
const Ring = () => (
  <svg className="ring" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" aria-hidden="true">
    <path pathLength="1" d="M63 7C38 0 9 17 6 47c-3 29 19 48 45 47 27-1 45-22 43-48C92 22 72 5 44 11" />
  </svg>
);
const TapArrow = () => (
  <svg viewBox="0 0 64 56" width="64" height="56" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path pathLength="1" d="M60 46C42 50 25 38 20 8" />
    <path pathLength="1" d="M7 21C12 16 16 11 19.5 5 24 10 29 14 35 17" />
  </svg>
);

function Plates({ loaded, done, usual, judged, hidden }: { loaded: Kind[]; done: number; usual: number | null; judged: boolean; hidden: boolean }) {
  const { t } = useLang();
  if (hidden) return <span />;
  if (usual === 0 && done === 0) return <span className="plates"><span className="count">{t.calendar.off}</span></span>;
  const total = Math.min(Math.max(done, usual ?? 0), 7);
  const short = judged && usual !== null && done < usual;
  return (
    <span className="plates" data-short={short ? "" : undefined} role="img" aria-label={t.calendar.done(done, usual)}>
      <span className="sleeve">
        {Array.from({ length: total }, (_, i) => <i key={i} data-kind={loaded[i]} />)}
      </span>
      <span className="count">{usual === null ? done : `${done}/${usual}`}</span>
    </span>
  );
}

function DayDetail({ dayId, workouts, kinds, missed, today, next, run, marks, onMarks, unit, onUnit, onHoliday }: {
  dayId: string; workouts: HevyWorkout[]; kinds: Record<string, Kind>; missed: boolean; today: string; next?: Group;
  run: string[]; marks: Marks; onMarks: (marks: Marks) => void; unit: Unit; onUnit: (unit: Unit) => void; onHoliday: (days: number) => void;
}) {
  const { t, f } = useLang();
  const [y, m, d] = dayId.split("-").map(Number);
  const isToday = dayId === today;
  const mark = marks[dayId];
  const future = dayId > today;
  // Si el descanso ya terminó, se propone lo que quedaba de él; si sigue, una semana al menos.
  const rest = run.filter((k) => k >= dayId).length;
  const holidayDays = run.at(-1) === today || future ? Math.max(7, rest) : rest;
  return (
    <section className="day-detail" aria-live="polite">
      <div className="row">
        <h2>{isToday ? t.day.today : f.capital(f.longDay(new Date(y, m - 1, d)))}</h2>
        {workouts.length > 0 && <UnitToggle unit={unit} onUnit={onUnit} />}
      </div>
      {workouts.length === 0 && (
        <div className="card pad reasons">
          {next && <p className="coming"><i className="plate" data-kind={next} aria-hidden="true" /><strong>{t.day.next(t.kinds[next])}</strong></p>}
          {future ? <p>{t.day.future}</p> : <p>
            {missed && !mark ? t.day.missed : isToday ? t.day.nothingYet : t.day.nothing} {t.day.decide}
          </p>}
          <div role="group" aria-label={t.day.question}>
            {(REASONS).filter((r) => !future || r === "holiday").map((r) => (
              <button key={r} aria-pressed={mark === r} onClick={() => (r === "holiday" ? onHoliday(holidayDays) : onMarks(setMarks(marks, [dayId], mark === r ? null : r)))}>
                <MarkIcon reason={r} />{r === "holiday" && future ? t.day.holidayFrom : t.reasons[r]}
              </button>
            ))}
          </div>
          {mark && mark !== "trained" && run.length > 1 && run.some((k) => marks[k] !== mark) && (
            <button className="whole" onClick={() => onMarks(setMarks(marks, run, mark))}>
              {t.day.whole(run.length)}
            </button>
          )}
        </div>
      )}
      {workouts.map((w) => <Workout key={w.id} workout={w} kind={kinds[w.id] ?? "mixed"} unit={unit} />)}
    </section>
  );
}

function Workout({ workout, kind, unit }: { workout: HevyWorkout; kind: Kind; unit: Unit }) {
  const { t, f } = useLang();
  const start = new Date(workout.start_time);
  const minutes = Math.round((Date.parse(workout.end_time) - start.getTime()) / 60_000);
  const working = workout.exercises.flatMap((e) => e.sets).filter((s) => s.type !== "warmup");
  const volume = working.reduce((n, s) => n + (s.weight_kg ?? 0) * (s.reps ?? 0), 0);
  const total = unit === "lb" ? volume / 0.45359237 : volume;

  return (
    <article className="workout" data-kind={kind}>
      <header>
        <h3>{workout.title}{kind && <i className="plate" aria-hidden="true" />}</h3>
        <dl>
          <div><dt>{t.day.started}</dt><dd>{f.time(start)}</dd></div>
          {minutes > 0 && minutes < 600 && <div><dt>{t.day.time}</dt><dd>{minutes} min</dd></div>}
          <div><dt>{t.day.sets}</dt><dd>{working.length}</dd></div>
          {total > 0 && <div><dt>{t.day.volume}</dt><dd>{f.whole(total)} {unit}</dd></div>}
        </dl>
      </header>
      <ul className="did">
        {workout.exercises.map((e, i) => {
          const sets = e.sets.filter((s) => s.type !== "warmup").length || e.sets.length;
          return <li key={i}><span>{e.title}</span><b>{t.day.setCount(sets)}</b></li>;
        })}
      </ul>
      <More label={t.more.sets}>
        <ul>
          {workout.exercises.map((e, i) => (
            <li key={i}>
              <strong>{e.title}</strong>
              <ol>
                {e.sets.map((s, j) => (
                  <li key={j} data-warmup={s.type === "warmup" ? "" : undefined}>
                    {describe(s, unit, t, f)}{s.type === "warmup" && <span> {t.day.warmup}</span>}
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
      </More>
    </article>
  );
}

function describe(s: HevySet, unit: Unit, t: Messages, f: Format) {
  const parts = [
    s.weight_kg ? f.weight(s.weight_kg, unit) : null,
    s.reps ? `${s.reps}${s.weight_kg ? "" : ` ${t.day.reps}`}` : null,
    s.distance_meters ? `${s.distance_meters} m` : null,
    s.duration_seconds ? `${Math.floor(s.duration_seconds / 60)}:${String(Math.round(s.duration_seconds % 60)).padStart(2, "0")}` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" × ") : t.day.done;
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

