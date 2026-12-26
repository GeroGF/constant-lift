"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { MAX_WORKOUTS, type View } from "@/lib/view";
import type { Unit } from "@/lib/comeback";
import type { Messages } from "@/lib/i18n";
import { kindOf, type Kind, type MuscleStatus } from "@/lib/muscles";
import { Calendar, KINDS, type Draft } from "./calendar";
import { addDays, dayKey } from "@/lib/calendar";
import { daysFrom, emptyRun, nextTrip, parseMarks, setMarks, setTrip, shiftDay, unexplainedDays, type Marks, type Trip } from "@/lib/marks";
import { countedDays, isActive, parsePhase, plan, targetForWeek, type Phase } from "@/lib/phase";
import { useLang } from "./lang";
import { BANDS, getProgress, getStreak, goalByWeek, lookFor, parseSeen } from "@/lib/band";
import { breakLevel } from "@/lib/rhythm";
import type { Open } from "@/lib/open";
import { stopAlerts } from "./push";
import { Alerts, alertsOn, timeZone, type AlertsState } from "./alerts";
import { NicknameStage, useNickname } from "./nickname";
import { NoteBack, NoteCard } from "./note";
import type { Card } from "./share";
import { findNickname, nicknameId, rarityOf } from "@/lib/nickname";
import { Tour, TOUR_EVENT, tourSeen } from "./tour";
import { RecentTrophies, Trophies, TrophyStage } from "./trophies";
import { findTrophies, keep, parseEarned, toCelebrate, type Earned } from "@/lib/trophies";
import { parseNote, type Note } from "@/lib/note";
import { PhasePicker } from "./phase";
import { Mascot, type Mood } from "./mascot";
import { BandCard, StreakCard } from "./band";
import { WhatIf } from "./what-if";

type Props = View & {
  username: string;
  /** En la demo, enseña el cartel de un trofeo recién ganado. */
  celebrate?: boolean;
  /** En la demo no se guarda nada en el navegador ni se escribe en Hevy. */
  demo?: boolean;
  /** Los avisos; no hay si el servidor no los tiene configurados. */
  alerts?: AlertsState;
  /** Lo guardado en el servidor, que manda sobre lo de este navegador. */
  saved?: Saved;
  open?: Open;
};
export type Saved = { marks: Marks; phase: Phase | null; injured: boolean; note: Note | null };

const TABS = [
  { name: "Calendar", icon: "M4 9h16M8 3v4M16 3v4M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" },
  { name: "Phase", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { name: "Trophies", icon: "M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 20h8" },
  { name: "What if", icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7.5V12l3 2" },
] as const;
const muscleName = (t: Messages, name: string) => (t.muscles as Record<string, string>)[name] ?? name;

// El gato se va hundiendo a medida que se alarga el parón.
const SAD: Mood[] = ["sad", "very-sad", "broken"];

const SKIES: Record<Mood | "back", string> = { happy: "day", back: "dawn", sad: "dusk", "very-sad": "rain", broken: "rain", injured: "calm", away: "beach" };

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

/** Baja hasta una tarjeta, cuando ya esté pintada. */
function show(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
}

export function Dashboard(p: Props) {
  const { t, f, lang } = useLang();
  // El calendario usa la hora local, que el servidor no conoce: se pinta en el navegador.
  const ready = useSyncExternalStore(never, () => true, () => false);
  const savedUnit = useSyncExternalStore(never, readUnit, () => "kg" as Unit);
  const [chosenUnit, setChosenUnit] = useState<Unit | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]["name"]>(p.open === "session" || p.open === "push" ? "What if" : p.open === "phase" ? "Phase" : "Calendar");
  const unit = chosenUnit ?? savedUnit;
  const savedInjured = useSyncExternalStore(never, () => !p.demo && readInjured(), () => false);
  const [chosenInjured, setChosenInjured] = useState<boolean | null>(p.saved?.injured ?? null);
  const injured = chosenInjured ?? savedInjured;
  const [simulated, setSimulated] = useState<number | null>(p.limit);

  /** Al curarse, los días de la lesión quedan explicados: ni cuentan como parón ni rompen la racha. */
  function recovered() {
    const trained = new Set(p.workouts.map((w) => dayKey(new Date(w.start_time))));
    const days = emptyRun(today, trained, lastDay, today).filter((k) => k < today && !marks[k]);
    changeMarks(setMarks(marks, days, "sick"));
    changeInjured(false);
  }

  function changeUnit(next: Unit) {
    setChosenUnit(next);
    try {
      localStorage.setItem("unit", next);
    } catch {}
  }

  function changeInjured(next: boolean) {
    setChosenInjured(next);
    if (p.demo) return;
    try {
      localStorage.setItem("injured", next ? "yes" : "no");
    } catch {}
  }

  // Las marcas van por cuenta, por si alguien conecta otra en el mismo navegador.
  const marksKey = `days:${p.username}`;
  const savedMarks = useSyncExternalStore(never, () => (p.demo ? null : readRaw(marksKey)), () => null);
  const [chosenMarks, setChosenMarks] = useState<Marks | null>(p.saved?.marks ?? null);
  const marks = useMemo(() => chosenMarks ?? parseMarks(savedMarks), [chosenMarks, savedMarks]);

  function changeMarks(next: Marks) {
    setChosenMarks(next);
    if (p.demo) return;
    try {
      localStorage.setItem(marksKey, JSON.stringify(next));
    } catch {}
  }

  const today = dayKey(new Date(p.now));
  const lastDay = dayKey(new Date(p.workouts[0].start_time));

  const phaseKey = `phase:${p.username}`;
  const savedPhase = useSyncExternalStore(never, () => (p.demo ? null : readRaw(phaseKey)), () => null);
  const [chosenPhase, setChosenPhase] = useState<Phase | null | undefined>(p.saved?.phase);
  const phase = useMemo(() => (chosenPhase === undefined ? parsePhase(savedPhase) : chosenPhase), [chosenPhase, savedPhase]);

  function changePhase(next: Phase | null) {
    setChosenPhase(next);
    if (p.demo) return;
    try {
      if (next) localStorage.setItem(phaseKey, JSON.stringify(next));
      else localStorage.removeItem(phaseKey);
    } catch {}
  }

  const noteKey = `note:${p.username}`;
  const [note, setNote] = useState<Note | null>(() => (p.demo ? { text: t.note.sample, date: shiftDay(today, -70), weeks: 7 } : p.saved ? p.saved.note : null));
  const [readNote, setReadNote] = useState(Boolean(p.demo || p.saved));
  if (ready && !readNote) {
    setReadNote(true);
    setNote(parseNote(readRaw(noteKey)));
  }

  const [editingNote, setEditingNote] = useState(false);
  // La confirmación se ve unos segundos y también desaparece.
  const [justKept, setJustKept] = useState(false);
  useEffect(() => {
    if (!justKept) return;
    const timer = setTimeout(() => setJustKept(false), 6000);
    return () => clearTimeout(timer);
  }, [justKept]);

  function changeNote(next: Note | null) {
    setNote(next);
    setEditingNote(false);
    setJustKept(next !== null);
    if (p.demo) return;
    try {
      if (next) localStorage.setItem(noteKey, JSON.stringify(next));
      else localStorage.removeItem(noteKey);
    } catch {}
  }

  // Con los avisos activados, los cambios se guardan también en el servidor.
  const [alerts, setAlerts] = useState<AlertsState>(p.alerts ?? { push: false, publicKey: "", mail: false });
  const synced = useRef(false);
  const on = !p.demo && alertsOn(alerts);
  useEffect(() => {
    if (!on) return;
    if (!synced.current) {
      synced.current = true;
      return;
    }
    const timer = setTimeout(() => {
      fetch("/api/alerts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marks, phase, injured, note, lang, tz: timeZone() }),
      }).catch(() => {});
    }, 400);
    return () => clearTimeout(timer);
  }, [on, marks, phase, injured, note, lang]);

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

  // La racha se calcula aquí porque las semanas dependen de la hora local.
  const bandKey = `streak:${p.username}`;
  const [seen] = useState(() => (p.demo || typeof window === "undefined" ? null : parseSeen(readRaw(bandKey))));
  const dates = useMemo(() => p.workouts.map((w) => w.start_time), [p.workouts]);
  const goals = useMemo(() => goalByWeek(dates, p.now), [dates, p.now]);
  const streak = useMemo(() => getStreak(dates, marks, phase, injured, p.now), [dates, marks, phase, injured, p.now]);
  const progress = useMemo(() => getProgress(dates, goals, marks, phase, injured, p.now), [dates, goals, marks, phase, injured, p.now]);
  const band = progress.band;
  const best = Math.max(streak.best, seen?.best ?? 0);
  const look = lookFor(band, streak);
  const newBand = seen !== null && BANDS.indexOf(band) > BANDS.indexOf(seen.band);
  useEffect(() => {
    if (p.demo) return;
    try {
      localStorage.setItem(bandKey, JSON.stringify({ best, band }));
    } catch {}
  }, [p.demo, bandKey, best, band]);

  // Los trofeos ganados no se pierden, aunque Hevy deje de dar los entrenos de entonces.
  const trophyKey = `trophies:${p.username}`;
  const [had] = useState(() => (p.demo || typeof window === "undefined" ? null : parseEarned(readRaw(trophyKey))));
  const trophies = useMemo(() => {
    const workouts = [...p.workouts].reverse().map((w) => ({ start: w.start_time, end: w.end_time, parts: p.parts[w.id], exercises: w.exercises.map((e) => e.exercise_template_id) }));
    return keep(findTrophies({ workouts, capped: p.workouts.length >= MAX_WORKOUTS, history: progress.history, marks, note, today }), had);
  }, [p.workouts, p.parts, progress, marks, note, today, had]);
  // Lo que ya se ha felicitado. La primera vez, lo que se traía ganado entra sin fiesta.
  const [seenTrophies, setSeenTrophies] = useState<Earned | null>(null);
  if (ready && readNote && seenTrophies === null) {
    const { back, ...rest } = trophies;
    setSeenTrophies(had ?? (p.celebrate && back ? rest : trophies));
  }
  const fresh = seenTrophies ? toCelebrate(trophies, seenTrophies) : [];
  useEffect(() => {
    if (p.demo || !seenTrophies) return;
    try {
      localStorage.setItem(trophyKey, JSON.stringify(seenTrophies));
    } catch {}
  }, [p.demo, trophyKey, seenTrophies]);

  // El mote del mes. En la demo no se estrena: se toca para verlo.
  const nickname = useMemo(
    () => findNickname([...p.workouts].reverse().map((w) => ({ start: w.start_time, end: w.end_time, kind: p.kinds[w.id] })), progress.history, p.now),
    [p.workouts, p.kinds, progress, p.now],
  );
  const nick = useNickname(nickname);
  const rarity = nickname ? rarityOf(nickname) : undefined;
  const nickKey = `nickname:${p.username}`;
  const [newNick, setNewNick] = useState(false);
  const [openNick, setOpenNick] = useState(false);
  const [askedNick, setAskedNick] = useState(false);
  if (ready && !askedNick) {
    setAskedNick(true);
    setNewNick(!p.demo && nickname !== null && readRaw(nickKey) !== nicknameId(nickname));
  }
  const closeNick = () => {
    setNewNick(false);
    setOpenNick(false);
    if (p.demo || !nickname) return;
    try {
      localStorage.setItem(nickKey, nicknameId(nickname));
    } catch {}
  };

  // El tutorial sale solo la primera vez, y luego con el botón "?" de arriba.
  const [touring, setTouring] = useState(false);
  const [askedTour, setAskedTour] = useState(false);
  if (ready && !askedTour) {
    setAskedTour(true);
    if (!p.open && !tourSeen()) setTouring(true);
  }
  useEffect(() => {
    const start = () => setTouring(true);
    addEventListener(TOUR_EVENT, start);
    return () => removeEventListener(TOUR_EVENT, start);
  }, []);

  const [draft, setDraft] = useState<Draft | null>(null);
  const upcoming = nextTrip(marks, today);
  const travelling = marks[today] === "holiday" ? upcoming : null;

  function planTrip() {
    setTab("Calendar");
    const trainedToday = lastDay === today;
    setDraft(upcoming ? { trip: upcoming, previous: upcoming } : { trip: { from: trainedToday ? shiftDay(today, 1) : today, days: 7 }, previous: null });
  }

  // Desde el aviso, "me voy de viaje" abre directamente el planificador.
  const [opened, setOpened] = useState(false);
  if (ready && !opened) {
    setOpened(true);
    if (p.open === "trip") planTrip();
  }

  /** Vuelta antes de tiempo: los días que ya pasaron siguen siendo vacaciones. */
  function backEarly(trip: Trip) {
    const spent = daysFrom(trip.from, today);
    changeMarks(setTrip(marks, spent > 0 ? { from: trip.from, days: spent } : null, trip));
    setDraft(null);
  }

  const away = marks[today] === "holiday" || marks[today] === "sick";
  const off = goal !== null && counted >= goal.limit && !away;

  function planned() {
    const trained = new Set(p.workouts.map((w) => dayKey(new Date(w.start_time))));
    const days = emptyRun(today, trained, lastDay, today).filter((k) => !marks[k]);
    changeMarks(setMarks(marks, days, "rest"));
  }

  // En el simulador, el gato reacciona al día que se está mirando.
  const imagining = tab === "What if" && simLimit !== null && simulated !== null && simulated >= simLimit && simulated > p.days;
  const level = imagining ? breakLevel(simulated!, simLimit!) : off ? breakLevel(counted, goal!.limit) : 0;
  const mood: Mood = injured || marks[today] === "sick" ? "injured" : level > 0 ? SAD[level - 1] : marks[today] === "holiday" ? "away" : "happy";
  // El cielo cuenta cómo vas: sol, atardecer, lluvia, amanecer…
  const sky = SKIES[mood === "happy" && look === "sunrise" ? "back" : mood];
  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.sky = sky;
    return () => void delete document.documentElement.dataset.sky;
  }, [ready, sky]);
  const say = t.says;
  const last = t.last(p.days);
  const until = (key: string) => f.shortDay(new Date(`${key}T12:00`));
  const usually = p.pace === null ? "" : say.usually(f.oneDecimal(p.pace));

  function message(): { title: string; text: string } {
    if (mood === "injured") return say.injured;
    if (imagining) return { title: say.imagining.title(simulated!), text: say.imagining.text };
    if (p.limit === null || p.pace === null) return { title: say.learning.title, text: `${last} ${say.learning.text}` };
    if (travelling) {
      const back = new Date(`${shiftDay(travelling.from, travelling.days)}T12:00`);
      return { title: say.holiday.title, text: say.holiday.text(f.longDay(back)) };
    }
    if (off) {
      const aim = active ? say.aiming(active.days) : usually;
      const context = level === 1 ? aim : level === 2 ? say.off.long : say.off.longest;
      return { title: say.off.title[level - 1](counted), text: `${context} ${say.off.unlogged}` };
    }
    if (ready && look === "sunrise") return { title: say.back.title, text: say.back.text };
    if (active?.kind === "busy") {
      return { title: say.busy.title(active.days), text: `${say.busy.week(thisWeek, active.days)} ${say.busy.back(until(active.until!))}` };
    }
    if (counted < p.days) return { title: say.explained.title, text: `${last} ${say.explained.text}` };
    if (active?.kind === "build") {
      return { title: thisWeek >= active.days ? say.build.done : say.build.title(active.days), text: `${say.build.week(thisWeek)} ${last}` };
    }
    return { title: say.rhythm.title, text: `${last} ${usually} ${say.rhythm.text(goal?.limit ?? p.limit)}` };
  }
  const { title, text } = message();
  const count = `${streak.weeks}${streak.open && p.workouts.length >= MAX_WORKOUTS ? "+" : ""}`;
  const card: Card = { look, weeks: count, label: t.streak.weeks(streak.weeks), name: p.demo || !p.username ? "" : `@${p.username}`, nick, rarity };

  return (
    <>
      {seenTrophies && fresh[0] ? (
        <TrophyStage
          key={fresh[0]}
          id={fresh[0]}
          earned={trophies}
          party
          again={seenTrophies[fresh[0]] !== undefined}
          left={fresh.length - 1}
          onClose={() => setSeenTrophies({ ...seenTrophies, [fresh[0]]: trophies[fresh[0]] })}
          onSee={() => setTab("Trophies")}
          onSkip={() => setSeenTrophies(trophies)}
        />
      ) : touring && (
        <Tour
          skip={[...(note && !editingNote ? ["note" as const] : []), ...(p.demo || p.alerts ? [] : ["alerts" as const])]}
          onTab={(to) => {
            setTab(to);
            setDraft(null);
            setSimulated(simLimit);
          }}
          onClose={() => {
            setTouring(false);
            setTab("Calendar");
            scrollTo({ top: 0, behavior: "instant" });
          }}
        />
      )}
      {nickname && (openNick || (newNick && !touring && seenTrophies && !fresh[0])) && (
        <NicknameStage nickname={nickname} party={newNick} card={streak.weeks > 0 ? card : null} onClose={closeNick} />
      )}
      <section className="scene">
        <div className="says">
          <h1>{title}</h1>
          <p>{text}</p>
          {off && !imagining && note && (
            <NoteBack
              note={note}
              onEdit={() => {
                setTab("Calendar");
                setEditingNote(true);
                show("note");
              }}
              onRemove={() => changeNote(null)}
            />
          )}
          <div className="replies">
            {off && !injured && (
              <>
                <button className="main" onClick={() => {
                  setTab("What if");
                  setSimulated(simLimit);
                }}>{t.replies.easy}</button>
                <button onClick={planned}>{t.replies.planned}</button>
                {active?.kind !== "busy" && <button onClick={() => setTab("Phase")}>{t.replies.busy}</button>}
              </>
            )}
            {ready && mood === "happy" && !note && !draft && (
              <button onClick={() => {
                setTab("Calendar");
                show("note");
              }}>{t.note.write}</button>
            )}
            {!injured && mood !== "injured" && !draft && (
              <button onClick={planTrip}>{upcoming ? t.replies.changeTrip : t.replies.away}</button>
            )}
            {travelling && !injured && !draft && <button onClick={() => backEarly(travelling)}>{t.replies.early}</button>}
            {/* En iPhone el aviso no trae botones: quien llega desde uno puede apagarlos aquí mismo. */}
            {p.open === "push" && on && (
              <button onClick={async () => (await stopAlerts()) && setAlerts({ ...alerts, push: false, email: null, confirmed: false })}>{t.alerts.stop}</button>
            )}
            {(injured || mood !== "injured") && (
              <button onClick={() => (injured ? recovered() : changeInjured(true))}>
                {injured ? t.replies.cleared : t.replies.injured}
              </button>
            )}
          </div>
        </div>
        <div className="cat">
          <Mascot mood={mood} band={ready ? look : "white"} waiting={!ready} />
          {ready && nick && <button className="nick-tag" data-rarity={rarity} data-long={nick.length > 36 ? "" : undefined} onClick={() => setOpenNick(true)}><span className="sr-only">{t.nick.title}: </span>{nick}</button>}
        </div>
      </section>

      <nav className="tabs" aria-label={t.sections}>
        {TABS.map(({ name, icon }) => (
          <button key={name} aria-current={tab === name ? "page" : undefined} onClick={() => {
            setTab(name);
            setDraft(null);
            setSimulated(simLimit);
          }}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={icon} />
            </svg>
            {t.tabs[name]}
          </button>
        ))}
      </nav>

      {!ready ? (
        <div className="card pad loading" role="status">{t.loading}</div>
      ) : tab === "Calendar" ? (
        <Calendar now={p.now} workouts={p.workouts} kinds={p.kinds} usual={goal?.usual ?? null} targetOf={(from, to) => targetForWeek(phase, from, to, goals.get(from) ?? p.usual ?? 0)} gaps={p.gaps} unit={unit} onUnit={changeUnit} marks={marks} onMarks={changeMarks} draft={draft} onDraft={setDraft} under={<RecentTrophies earned={trophies} onAll={() => setTab("Trophies")} />} below={<StreakCard streak={streak} best={best} count={count} card={card} />} />
      ) : tab === "Phase" ? (
        learned === null ? (
          <p className="card pad">{t.phase.needWeeks}</p>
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
      ) : tab === "Trophies" ? (
        <Trophies earned={trophies} nick={nick} rarity={rarity} />
      ) : simLimit === null ? (
        <p className="card pad">{t.needWeeks}</p>
      ) : (
        <WhatIf
          now={p.now}
          daysOff={p.days}
          limit={simLimit}
          muscles={(p.muscles ?? []).map(({ name, days, limit }) => ({ name: muscleName(t, name), days, limit }))}
          workouts={p.comeback}
          assisted={p.assisted}
          unit={unit}
          onUnit={changeUnit}
          injured={injured}
          onInjured={changeInjured}
          onDay={setSimulated}
          demo={p.demo}
        />
      )}
      {ready && tab === "What if" && <Muscles muscles={p.muscles} />}
      {ready && tab === "Calendar" && (
        <>
          {!note || editingNote ? (
            <NoteCard note={note} onNote={changeNote} onCancel={() => setEditingNote(false)} today={today} weeks={streak.weeks} saved={on} />
          ) : justKept && <p className="note-kept" role="status"><strong>{t.note.kept}</strong> {t.note.keptText}</p>}
          <BandCard look={look} progress={progress} isNew={newBand} />
        </>
      )}
      {(p.demo || p.alerts) && ready && <Alerts alerts={alerts} onAlerts={setAlerts} saved={{ marks, phase, injured, note }} days={counted} showNote={Boolean(p.demo || off)} demo={p.demo} />}
    </>
  );
}

function Muscles({ muscles }: { muscles: MuscleStatus[] | null }) {
  const { t } = useLang();
  if (muscles === null) return <p className="card pad intro">{t.muscleTab.failed}</p>;
  if (muscles.length === 0) return null;
  const groups = KINDS
    .map((kind) => ({ kind, list: muscles.filter((m) => kindOf(m.name) === kind) }))
    .filter((g) => g.list.length > 0);
  return (
    <>
      <h2 className="intro">{t.muscleTab.title}</h2>
      <p className="intro-text">{t.muscleTab.intro}</p>
      <div className="muscle-groups">
        {groups.map(({ kind, list }) => (
          <section key={kind} className="card pad" data-kind={kind}>
            <h3>{kind === "mixed" ? t.core : t.kinds[kind]}</h3>
            {list.map((m) => (
              <div key={m.name} className="muscle" data-overdue={m.overdue ? "" : undefined}>
                <span>{muscleName(t, m.name)}</span>
                <span className="when">{t.ago(m.days)}</span>
                <div className="meter" aria-hidden="true"><i style={{ width: `${Math.min(100, (m.days / m.limit) * 100)}%` }} /></div>
              </div>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
