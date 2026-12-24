"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import type { RoutineStatus } from "@/lib/adherence";
import type { Unit } from "@/lib/comeback";
import type { HevyWorkout } from "@/lib/hevy";
import { kindOf, type Kind, type MuscleStatus } from "@/lib/muscles";
import { Calendar, KINDS } from "./calendar";
import { addDays, dayKey } from "@/lib/calendar";
import { emptyRun, parseMarks, setMarks, unexplainedDays, type Marks } from "@/lib/marks";
import { countedDays, isActive, parsePhase, plan, targetForWeek, type Phase } from "@/lib/phase";
import { PhasePicker } from "./phase";
import { Mascot, type Mood } from "./mascot";
import { WhatIf } from "./what-if";

type Props = {
  username: string;
  now: number;
  days: number;
  limit: number | null;
  pace: number | null;
  usual: number | null;
  gaps: { from: string; to: string; alertDay: number }[];
  workouts: HevyWorkout[];
  kinds: Record<string, Kind>;
  routines: RoutineStatus[] | null;
  muscles: MuscleStatus[] | null;
  comeback: HevyWorkout[];
  assisted: string[];
};

const TABS = [
  { name: "Calendar", icon: "M4 9h16M8 3v4M16 3v4M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" },
  { name: "Phase", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { name: "Routines", icon: "M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M12 6.5h8M12 12.5h8M12 18.5h8" },
  { name: "Muscles", icon: "M3 12h18M6.5 7v10M17.5 7v10M10 9.5v5M14 9.5v5" },
  { name: "What if", icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7.5V12l3 2" },
] as const;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const ago = (days: number) => (days === 0 ? "Last 24 hours" : `${plural(days, "day")} ago`);

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" });

const never = () => () => {};
function readUnit(): Unit {
  try {
    return localStorage.getItem("unit") === "lb" ? "lb" : "kg";
  } catch {
    return "kg";
  }
}

function readRaw(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readInjured() {
  try {
    return localStorage.getItem("injured") === "yes";
  } catch {
    return false;
  }
}

export function Dashboard(p: Props) {
  // El calendario usa la hora local, que el servidor no conoce: se pinta en el navegador.
  const ready = useSyncExternalStore(never, () => true, () => false);
  const savedUnit = useSyncExternalStore(never, readUnit, () => "kg" as Unit);
  const [chosenUnit, setChosenUnit] = useState<Unit | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]["name"]>("Calendar");
  const unit = chosenUnit ?? savedUnit;
  const savedInjured = useSyncExternalStore(never, readInjured, () => false);
  const [chosenInjured, setChosenInjured] = useState<boolean | null>(null);
  const injured = chosenInjured ?? savedInjured;
  const [simulated, setSimulated] = useState<number | null>(p.limit);

  function changeUnit(next: Unit) {
    setChosenUnit(next);
    try {
      localStorage.setItem("unit", next);
    } catch {}
  }

  function changeInjured(next: boolean) {
    setChosenInjured(next);
    try {
      localStorage.setItem("injured", next ? "yes" : "no");
    } catch {}
  }

  // Las marcas van por cuenta, por si alguien conecta otra en el mismo navegador.
  const marksKey = `days:${p.username}`;
  const savedMarks = useSyncExternalStore(never, () => readRaw(marksKey), () => null);
  const [chosenMarks, setChosenMarks] = useState<Marks | null>(null);
  const marks = useMemo(() => chosenMarks ?? parseMarks(savedMarks), [chosenMarks, savedMarks]);

  function changeMarks(next: Marks) {
    setChosenMarks(next);
    try {
      localStorage.setItem(marksKey, JSON.stringify(next));
    } catch {}
  }

  const today = dayKey(new Date(p.now));
  const lastDay = dayKey(new Date(p.workouts[0].start_time));
  
  const phaseKey = `phase:${p.username}`;
  const savedPhase = useSyncExternalStore(never, () => readRaw(phaseKey), () => null);
  const [chosenPhase, setChosenPhase] = useState<Phase | null | undefined>(undefined);
  const phase = useMemo(() => (chosenPhase === undefined ? parsePhase(savedPhase) : chosenPhase), [chosenPhase, savedPhase]);

  function changePhase(next: Phase | null) {
    setChosenPhase(next);
    try {
      if (next) localStorage.setItem(phaseKey, JSON.stringify(next));
      else localStorage.removeItem(phaseKey);
    } catch {}
  }

  const learned = p.usual !== null && p.limit !== null ? { usual: p.usual, limit: p.limit } : null;
  const goal = learned ? plan(phase, today, learned) : null;
  const counted = countedDays(phase, today, unexplainedDays(p.days, lastDay, today, marks));
  const active = isActive(phase, today) ? phase : null;
  // Con un límite infinito (cero entrenos) el simulador usa tu ritmo de siempre.
  const simLimit = goal && Number.isFinite(goal.limit) ? goal.limit : p.limit;

  const now = new Date(p.now);
  const monday = dayKey(addDays(now, -((now.getDay() + 6) % 7)));
  const thisWeek =
    p.workouts.filter((w) => dayKey(new Date(w.start_time)) >= monday).length +
    Object.entries(marks).filter(([k, v]) => v === "trained" && k >= monday && k <= today).length;

  const away = marks[today] === "holiday" || marks[today] === "sick";
  const off = goal !== null && counted >= goal.limit && !away;

  function planned() {
    const trained = new Set(p.workouts.map((w) => dayKey(new Date(w.start_time))));
    const days = emptyRun(today, trained, lastDay, today).filter((k) => !marks[k]);
    changeMarks(setMarks(marks, days, "rest"));
  }

  // En el simulador, el gato reacciona al día que se está mirando.
  const imagining = tab === "What if" && simLimit !== null && !off && simulated !== null && simulated >= simLimit && simulated > p.days;
  const mood: Mood = injured || marks[today] === "sick" ? "injured" : off || imagining ? "sad" : marks[today] === "holiday" ? "away" : "happy";
  const last = p.days === 0 ? "You trained in the last 24 hours." : `Your last workout was ${plural(p.days, "day")} ago.`;
  const message =
    mood === "injured"
      ? { title: "Heal first. The bar can wait.", text: "No pressure to train right now. Go by what your doctor or physio says." }
      : imagining
        ? { title: `${plural(simulated!, "day")} without you?`, text: "Only imagining it. Move the slider to see what would happen, and how you'd come back." }
        : p.limit === null || p.pace === null
          ? { title: "Still learning your rhythm.", text: `${last} Give me four weeks of regular workouts and I'll tell a rest from a break.` }
          : marks[today] === "holiday"
            ? { title: "Enjoy the time off.", text: "It doesn't count as a break. I'll be here when you're back." }
            : active?.kind === "busy" && !off
              ? {
                  title: active.days === 0 ? "Life first. I'll wait." : `${plural(active.days, "day")} a week is plenty.`,
                  text: `${active.days === 0 ? "No workouts asked." : `This week: ${thisWeek} of ${active.days}.`} Back to normal on ${dayFormat.format(new Date(`${active.until}T12:00`))}.`,
                }
              : active?.kind === "build" && !off && counted === p.days
                ? {
                    title: thisWeek >= active.days ? "Week done. Look at you." : `Building up to ${active.days} a week.`,
                    text: `This week: ${thisWeek} ${thisWeek === 1 ? "workout" : "workouts"}. ${last}`,
                  }
            : off
              ? { title: `${plural(counted, "day")} off. Rest or slipping?`, text: `${active ? `You're aiming for ${active.days} a week.` : `You usually go about ${p.pace.toFixed(1)} times a week.`} If you trained and didn't log it, tap that day in the calendar.` }
              : counted < p.days
                ? { title: "Got it. See you soon.", text: `${last} The days you've explained don't count as a break.` }
                : { title: "You're in rhythm. Keep lifting.", text: `${last} You usually go about ${p.pace.toFixed(1)} times a week. After ${plural(goal?.limit ?? p.limit, "day")} off, it stops being rest.` };

  return (
    <>
      <section className="scene">
        <div className="says">
          <h1>{message.title}</h1>
          <p>{message.text}</p>
          <div className="replies">
            {off && !injured && (
              <>
                <button className="main" onClick={() => {
                  setTab("What if");
                  setSimulated(simLimit);
                }}>Get my easy session</button>
                <button onClick={planned}>It was planned</button>
                {active?.kind !== "busy" && <button onClick={() => setTab("Phase")}>I'm busy these days</button>}
              </>
            )}
            {(injured || mood !== "injured") && (
              <button onClick={() => changeInjured(!injured)}>
                {injured ? "I'm cleared to train again" : "I'm injured"}
              </button>
            )}
          </div>
        </div>
        <Mascot mood={mood} />
      </section>

      <nav className="tabs" aria-label="Sections">
        {TABS.map((t) => (
          <button key={t.name} aria-current={tab === t.name ? "page" : undefined} onClick={() => {
            setTab(t.name);
            setSimulated(simLimit);
          }}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={t.icon} />
            </svg>
            {t.name}
          </button>
        ))}
      </nav>

      {!ready ? (
        <div className="card pad loading" role="status">Loading your workouts</div>
      ) : tab === "Calendar" ? (
        <Calendar now={p.now} workouts={p.workouts} kinds={p.kinds} usual={goal?.usual ?? null} targetOf={(from, to) => targetForWeek(phase, from, to, p.usual ?? 0)} gaps={p.gaps} unit={unit} onUnit={changeUnit} marks={marks} onMarks={changeMarks} />
      ) : tab === "Phase" ? (
        learned === null ? (
          <p className="card pad">This needs at least four weeks of regular workouts, so I know where you're starting from.</p>
        ) : (
          <PhasePicker
            key={`${phase?.kind}-${phase?.from}-${phase?.until}`}
            now={p.now}
            phase={phase}
            onPhase={changePhase}
            learned={goal && !active ? goal : learned}
            workouts={p.workouts}
            assisted={p.assisted}
            unit={unit}
            onUnit={changeUnit}
          />
        )
      ) : tab === "Routines" ? (
        <Routines routines={p.routines} />
      ) : tab === "Muscles" ? (
        <Muscles muscles={p.muscles} />
      ) : simLimit === null ? (
        <p className="card pad">This needs at least four weeks of regular workouts.</p>
      ) : (
        <WhatIf
          now={p.now}
          daysOff={p.days}
          limit={simLimit}
          muscles={(p.muscles ?? []).map(({ name, days, limit }) => ({ name, days, limit }))}
          workouts={p.comeback}
          assisted={p.assisted}
          unit={unit}
          onUnit={changeUnit}
          injured={injured}
          onInjured={changeInjured}
          onDay={setSimulated}
        />
      )}
    </>
  );
}

function Routines({ routines }: { routines: RoutineStatus[] | null }) {
  if (routines === null) return <p className="card pad">We couldn't read your routines from Hevy. Reload to try again.</p>;
  if (routines.length === 0) {
    return <p className="card pad">None of your recent workouts started from a saved routine. Start them from a routine in Hevy and they'll show up here.</p>;
  }
  return (
    <div className="routines">
      {routines.map((r) => {
        const percent = r.setsPlanned ? Math.round((r.setsDone / r.setsPlanned) * 100) : 100;
        return (
          <article key={r.id} className="card pad routine" data-overdue={r.overdue ? "" : undefined}>
            <h2>{r.title}</h2>
            <p className="when">{ago(r.days)}{r.overdue && ". It's due"}</p>
            <div className="meter" role="img" aria-label={`${r.setsDone} of ${r.setsPlanned} sets done`}><i style={{ width: `${percent}%` }} /></div>
            <p>{r.setsDone} of {r.setsPlanned} sets done last time</p>
            {r.skipped.length > 0 && (
              <details>
                <summary>{plural(r.skipped.length, "exercise")} not done</summary>
                <ul>{r.skipped.map((s, i) => <li key={i}>{s}</li>)}</ul>
              </details>
            )}
          </article>
        );
      })}
    </div>
  );
}

function Muscles({ muscles }: { muscles: MuscleStatus[] | null }) {
  if (muscles === null) return <p className="card pad">We couldn't read your exercises from Hevy. Reload to try again.</p>;
  if (muscles.length === 0) return <p className="card pad">Muscles appear here once you've trained them regularly for four weeks.</p>;
  const groups = (Object.keys(KINDS) as Kind[])
    .map((kind) => ({ kind, list: muscles.filter((m) => kindOf(m.name) === kind) }))
    .filter((g) => g.list.length > 0);
  return (
    <>
      <p className="intro">A bar fills up as days go by without training that muscle. Full means it's past its normal rest.</p>
      <div className="muscle-groups">
        {groups.map(({ kind, list }) => (
          <section key={kind} className="card pad" data-kind={kind}>
            <h2>{kind === "mixed" ? "Core" : KINDS[kind]}</h2>
            {list.map((m) => (
              <div key={m.name} className="muscle" data-overdue={m.overdue ? "" : undefined}>
                <span>{m.name}</span>
                <span className="when">{ago(m.days)}</span>
                <div className="meter" aria-hidden="true"><i style={{ width: `${Math.min(100, (m.days / m.limit) * 100)}%` }} /></div>
              </div>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
