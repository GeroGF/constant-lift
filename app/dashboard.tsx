"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { MAX_WORKOUTS, type View } from "@/lib/view";
import type { Unit } from "@/lib/comeback";
import type { Messages } from "@/lib/i18n";
import { kindOf } from "@/lib/muscles";
import { balanceOf, MINIMUM, type Balance } from "@/lib/balance";
import { Calendar, type Draft } from "./calendar";
import { addDays, dayKey } from "@/lib/calendar";
import { COME_BACK, timeAway, daysFrom, emptyRun, nextTrip, parseMarks, setMarks, setTrip, shiftDay, unexplainedDays, type Marks, type Trip } from "@/lib/marks";
import { keepWeek, countedDays, isActive, parsePhase, plan, targetForWeek, type Phase, limitFor, parseStart } from "@/lib/phase";
import { useLang } from "./lang";
import { BANDS, COATS, type Band, getProgress, getStreak, goalByWeek, lookFor, parseSeen } from "@/lib/band";
import { breakLevel, daysSince, getRhythm } from "@/lib/rhythm";
import { stageAt } from "@/lib/what-if";
import type { Open } from "@/lib/open";
import { stopAlerts } from "./push";
import { Alerts, alertsOn, timeZone, type AlertsState } from "./alerts";
import { NicknameStage, NicknameWall, Tag, useNickname } from "./nickname";
import { Install } from "./install";
import { Beak } from "./beak";
import { More } from "./more";
import { Envelope, LetterBox, LetterStage } from "./letter";
import { NoteCard } from "./note";
import type { Card } from "./share";
import { poseFor } from "@/lib/pose";
import { byRarity, findNickname, nicknameId, nicknameSessions, pastNicknames, rarityOf } from "@/lib/nickname";
import { Tour, TOUR_EVENT, tourSeen, type Tab } from "./tour";
import { LevelStage, type Rise } from "./level";
import { Trophies, TrophyStage } from "./trophies";
import { findTrophies, keep, parseEarned, toCelebrate, type Earned, type Trophy } from "@/lib/trophies";
import { LETTERS_MAX, parseLetters, parseNote, wantsAnother, type Note } from "@/lib/note";
import { forecast } from "@/lib/forecast";
import { learnedCut, lessons } from "@/lib/lesson";
import { planNext, whoseTurn, type Group } from "@/lib/next";
import { Next } from "./next";
import { Goal } from "./phase";
import { AskDays, DaysPicker, Learning, LEARNING_WEEKS } from "./start";
import { Mascot, type Mood } from "./mascot";
import { BandCard, StreakCard } from "./band";
import { useSwipe } from "./swipe";
import { Page, usePages } from "./pages";
import { Done, Session, type InHevy } from "./session";
import { WhatIf } from "./what-if";

type Props = View & {
  username: string;
  /** En la demo, enseña el cartel de un trofeo recién ganado. */
  celebrate?: boolean;
  /** En la demo no se guarda nada en el navegador ni se escribe en Hevy. */
  demo?: boolean;
  /** Los avisos; no hay si el servidor no los tiene configurados. */
  alerts?: AlertsState;
  /** La sesión fácil que ya está en Hevy para este parón. */
  easy?: InHevy;
  /** Lo guardado en el servidor, que manda sobre lo de este navegador. */
  saved?: Saved;
  open?: Open;
};
export type Saved = { marks: Marks; phase: Phase | null; injured: boolean; note: Note | null; start: number | null };

const TABS = [
  { name: "Home", icon: "M3.5 11.5 12 4l8.5 7.5M6 10v9.5h12V10M10 19.5V14h4v5.5" },
  { name: "Train", icon: "M8 12h8M4.8 7.5v9M8 5v14M16 5v14M19.2 7.5v9M2.3 10.5v3M21.7 10.5v3" },
  { name: "Calendar", icon: "M4 9h16M8 3v4M16 3v4M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" },
  { name: "Trophies", icon: "M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 20h8" },
] as const;
const muscleName = (t: Messages, name: string) => (t.muscles as Record<string, string>)[name] ?? name;

// El gato se va hundiendo a medida que se alarga el parón.
const SAD: Mood[] = ["sad", "very-sad", "broken"];

const SKIES: Record<Mood | "back", string> = { happy: "day", back: "dawn", sad: "dusk", "very-sad": "rain", broken: "rain", injured: "calm", away: "beach" };

// Cada pestaña tiene su sala. La de inicio se queda con el cielo.
const ROOMS: Partial<Record<Tab, string>> = { Train: "evening", Calendar: "gym", Trophies: "trophies" };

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
function show(id: string, block: ScrollLogicalPosition = "center") {
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
}

const unsentKey = (username: string) => `unsent:${username}`;

let demoNickSeen = false;

/**
 * Con los avisos activados manda lo que guarda el servidor, salvo que el último cambio de este
 * navegador no le llegara: sin conexión, o cerrando la página enseguida. Entonces manda el navegador.
 */
export function Dashboard(p: Props) {
  const ready = useSyncExternalStore(never, () => true, () => false);
  const [unsent, setUnsent] = useState<boolean | null>(null);
  if (ready && unsent === null) setUnsent(p.saved !== undefined && readRaw(unsentKey(p.username)) !== null);
  return <Content key={unsent ? "browser" : "server"} {...p} saved={unsent ? undefined : p.saved} unsent={unsent === true} />;
}

function Content(p: Props & { unsent: boolean }) {
  const { t, f, lang } = useLang();
  // El calendario usa la hora local, que el servidor no conoce: se pinta en el navegador.
  const ready = useSyncExternalStore(never, () => true, () => false);
  const savedUnit = useSyncExternalStore(never, readUnit, () => "kg" as Unit);
  const [chosenUnit, setChosenUnit] = useState<Unit | null>(null);
  const [tab, setTab] = useState<Tab>(p.open === "session" || p.open === "phase" ? "Train" : "Home");
  const unit = chosenUnit ?? savedUnit;
  const savedInjured = useSyncExternalStore(never, () => !p.demo && readInjured(), () => false);
  const [chosenInjured, setChosenInjured] = useState<boolean | null>(p.saved?.injured ?? null);
  const injured = chosenInjured ?? savedInjured;
  const [simulated, setSimulated] = useState<number | null>(p.limit);

  // El último entreno de antes de la lesión: si hay otro después, toca preguntar si ya está bien.
  const hurtKey = `injured:${p.username}`;
  const latestStart = p.workouts[0].start_time;
  const [hurtFrom, setHurtFrom] = useState<string | null>(null);
  const [readHurt, setReadHurt] = useState(false);
  function changeHurt(from: string | null) {
    setHurtFrom(from);
    if (p.demo) return;
    try {
      if (from) localStorage.setItem(hurtKey, from);
      else localStorage.removeItem(hurtKey);
    } catch {}
  }
  if (ready && !readHurt) {
    setReadHurt(true);
    if (injured) changeHurt((!p.demo && readRaw(hurtKey)) || latestStart);
  }
  const healed = injured && hurtFrom !== null && Date.parse(latestStart) > Date.parse(hurtFrom);

  /** «Todavía no»: sigue la lesión, y se vuelve a preguntar con el próximo entreno. */
  function stillInjured() {
    changeMarks(marks);
    changeHurt(latestStart);
  }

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
    changeHurt(next ? latestStart : null);
    if (p.demo) return;
    try {
      localStorage.setItem("injured", next ? "yes" : "no");
    } catch {}
  }

  // Las marcas van por cuenta, por si alguien conecta otra en el mismo navegador.
  const marksKey = `days:${p.username}`;
  const savedMarks = useSyncExternalStore(never, () => (p.demo ? null : readRaw(marksKey)), () => null);
  const [chosenMarks, setChosenMarks] = useState<Marks | null>(p.saved?.marks ?? null);
  const marks = useMemo(() => {
    const own = chosenMarks ?? parseMarks(savedMarks);
    if (!healed) return own;
    // Los días entre la lesión y el primer entreno de después no rompen la racha.
    const trained = new Set(p.workouts.map((w) => dayKey(new Date(w.start_time))));
    const until = dayKey(new Date(latestStart));
    const days: string[] = [];
    for (let k = shiftDay(dayKey(new Date(hurtFrom!)), 1); k < until; k = shiftDay(k, 1)) if (!trained.has(k) && !own[k]) days.push(k);
    return setMarks(own, days, "sick");
  }, [chosenMarks, savedMarks, healed, hurtFrom, latestStart, p.workouts]);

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

  // Los días que quiere entrenar quien empieza, hasta que se conozca su ritmo.
  const startKey = `start:${p.username}`;
  const savedStart = useSyncExternalStore(never, () => (p.demo ? null : readRaw(startKey)), () => null);
  const [chosenStart, setChosenStart] = useState<number | null>(p.saved?.start ?? null);
  const start = chosenStart ?? parseStart(savedStart);
  function changeStart(days: number) {
    setChosenStart(days);
    store(startKey, days);
  }

  function changePhase(next: Phase | null) {
    setChosenPhase(next);
    if (p.demo) return;
    try {
      if (next) localStorage.setItem(phaseKey, JSON.stringify(next));
      else localStorage.removeItem(phaseKey);
    } catch {}
  }

  const noteKey = `note:${p.username}`;
  const [note, setNote] = useState<Note | null>(() => (p.demo ? { text: t.note.sample, date: shiftDay(today, -70), weeks: 7, ...(p.celebrate && { read: shiftDay(today, -1) }) } : p.saved ? p.saved.note : null));
  // Las ya leídas que se cambiaron por otra. Como los trofeos, viven en este navegador.
  const lettersKey = `letters:${p.username}`;
  const [oldLetters, setOldLetters] = useState<Note[]>(() => (p.demo ? [{ text: t.note.older, date: shiftDay(today, -190), weeks: 3, read: shiftDay(today, -120) }] : []));
  const [readNote, setReadNote] = useState(Boolean(p.demo));
  if (ready && !readNote) {
    setReadNote(true);
    if (!p.saved) setNote(parseNote(readRaw(noteKey)));
    setOldLetters(parseLetters(readRaw(lettersKey)));
  }

  const [reading, setReading] = useState<Note | null>(null);
  // La confirmación se ve unos segundos y también desaparece.
  const [justKept, setJustKept] = useState(false);
  useEffect(() => {
    if (!justKept) return;
    const timer = setTimeout(() => setJustKept(false), 6000);
    return () => clearTimeout(timer);
  }, [justKept]);

  function store(key: string, value: unknown) {
    if (p.demo) return;
    try {
      if (value) localStorage.setItem(key, JSON.stringify(value));
      else localStorage.removeItem(key);
    } catch {}
  }

  function changeNote(next: Note | null) {
    setNote(next);
    store(noteKey, next);
  }

  function changeOldLetters(next: Note[]) {
    setOldLetters(next);
    store(lettersKey, next);
  }

  /** Una carta nueva. La anterior, ya leída, pasa con las viejas. */
  function sealLetter(next: Note) {
    if (note?.read) changeOldLetters([...oldLetters, note].slice(-LETTERS_MAX));
    changeNote(next);
    setJustKept(true);
  }

  // Lo que hay en la caja: las viejas y la última, si ya se ha abierto.
  const readLetters = useMemo(() => (note?.read ? [...oldLetters, note] : oldLetters), [oldLetters, note]);
  const letters = useMemo(() => (note ? [...oldLetters, note] : oldLetters), [oldLetters, note]);

  // Con los avisos activados, los cambios se guardan también en el servidor.
  const [alerts, setAlerts] = useState<AlertsState>(p.alerts ?? { push: false, publicKey: "", mail: false });
  // Si quedó algo sin enviar, se envía nada más entrar.
  const synced = useRef(p.unsent);
  const on = !p.demo && alertsOn(alerts);
  useEffect(() => {
    if (!on) return;
    if (!synced.current) {
      synced.current = true;
      return;
    }
    store(unsentKey(p.username), "yes");
    const timer = setTimeout(() => {
      fetch("/api/alerts", {
        method: "PUT",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marks, phase, injured, note, start, unit, lang, tz: timeZone() }),
      }).then((res) => {
        // Si mientras tanto ha cambiado algo más, ya se está enviando otra vez.
        if (res.ok && !stale) store(unsentKey(p.username), null);
      }).catch(() => {});
    }, 400);
    let stale = false;
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [on, marks, phase, injured, note, start, unit, lang]);

  // Lo que manda el servidor se copia aquí: al apagar los avisos se borra de allí, y no debe perderse.
  const { saved, username, demo } = p;
  useEffect(() => {
    if (demo || !saved) return;
    for (const [key, value] of [["days", saved.marks], ["phase", saved.phase], ["note", saved.note], ["start", saved.start]] as const) {
      store(`${key}:${username}`, value);
    }
    try {
      localStorage.setItem("injured", saved.injured ? "yes" : "no");
    } catch {}
    // Solo al abrir la página: después, cada cambio ya se guarda en los dos sitios.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const known = p.usual !== null && p.limit !== null;
  const learned = known ? { usual: p.usual!, limit: p.limit! } : start ? { usual: start, limit: limitFor(start) } : null;
  const week = Math.min(LEARNING_WEEKS, Math.floor((p.now - Date.parse(p.workouts.at(-1)!.start_time)) / (7 * 86_400_000)) + 1);
  const goal = learned ? plan(phase, today, learned) : null;
  const counted = countedDays(phase, today, unexplainedDays(p.days, lastDay, today, marks));
  const active = isActive(phase, today) ? phase : null;
  // Con un límite infinito (cero entrenos) el simulador usa tu ritmo de siempre.
  const simLimit = goal && Number.isFinite(goal.limit) ? goal.limit : p.limit;

  const now = new Date(p.now);
  const monday = dayKey(addDays(now, -((now.getDay() + 6) % 7)));
  const thisWeek =
    new Set(p.workouts.map((w) => dayKey(new Date(w.start_time))).filter((k) => k >= monday)).size +
    Object.entries(marks).filter(([k, v]) => v === "trained" && k >= monday && k <= today).length;

  // La racha se calcula aquí porque las semanas dependen de la hora local.
  const bandKey = `streak:${p.username}`;
  const [seen, setSeen] = useState(() => (p.demo || typeof window === "undefined" ? null : parseSeen(readRaw(bandKey))));
  const [risen, setRisen] = useState<{ band: Band; coat: boolean } | null>(null);
  const dates = useMemo(() => p.workouts.map((w) => w.start_time), [p.workouts]);
  const goals = useMemo(() => goalByWeek(dates, p.now, known ? null : start), [dates, p.now, known, start]);
  const streak = useMemo(() => getStreak(dates, marks, phase, injured, p.now), [dates, marks, phase, injured, p.now]);
  const progress = useMemo(() => {
    const all = getProgress(dates, goals, marks, phase, injured, p.now, p.workouts.length >= MAX_WORKOUTS ? seen?.known : null);
    if (!p.demo) return all;
    // En la demo solo suman las ocho últimas semanas: así Rupert sigue gris y el color nuevo es una sorpresa.
    const latest = getProgress(dates, new Map([...goals].slice(-8)), marks, phase, injured, p.now, null, "");
    return { ...latest, history: all.history.map((w) => ({ ...w, gold: false })) };
  }, [dates, goals, marks, phase, injured, p.now, p.demo, p.workouts.length, seen]);
  const band = progress.band;
  // El color ganado es para siempre, aunque Hevy deje de dar los entrenos de entonces.
  const coat = COATS[Math.max(COATS.indexOf(progress.coat), COATS.indexOf(seen?.coat ?? "gray"))];
  const closed = progress.history.at(-2);
  const best = Math.max(streak.best, seen?.best ?? 0);
  const look = lookFor(band, streak);
  // Un entreno marcado a mano no dice qué se entrenó: entonces, la postura de siempre.
  const latest = p.workouts[0];
  const unlogged = latest && Object.entries(marks).some(([k, v]) => v === "trained" && k <= today && k > dayKey(new Date(latest.start_time)));
  const pose = poseFor(latest && !unlogged ? p.kinds[latest.id] : undefined, progress.done > 0 && progress.done >= progress.target);
  const reached = useMemo(() => ({ best, band, coat, known: closed ? { monday: closed.monday, weeks: closed.weeks } : null }), [best, band, coat, closed]);
  // Lo que se felicita: un color nuevo, una cinta nueva (de la dorada ya se encarga su trofeo)
  // o, la primera vez, todo lo que se traía ganado de Hevy.
  const newCoat = seen !== null && coat !== seen.coat;
  // Recuperar una cinta por explicar un parón no se felicita: hay que haber entrenado.
  const higher = seen !== null && !newCoat && p.days < (learned?.limit ?? Infinity) && BANDS.indexOf(band) > BANDS.indexOf(seen.band);
  const rise: Rise | null = p.demo ? null
    : newCoat || (seen === null && coat !== "gray" && !risen) ? (seen !== null && band === "white" ? "coat" : "veteran")
    : higher && band !== "gold" ? "band" : null;
  const endRise = () => {
    setRisen({ band, coat: newCoat });
    setSeen(reached);
  };
  const newBand = newCoat || higher || risen?.band === band;
  useEffect(() => {
    // Hasta que no se ve la enhorabuena, no se da por visto.
    if (p.demo || rise) return;
    try {
      localStorage.setItem(bandKey, JSON.stringify(reached));
    } catch {}
  }, [p.demo, bandKey, reached, rise]);

  // Los trofeos ganados no se pierden, aunque Hevy deje de dar los entrenos de entonces.
  const trophyKey = `trophies:${p.username}`;
  const [had] = useState(() => (p.demo || typeof window === "undefined" ? null : parseEarned(readRaw(trophyKey))));
  const trophies = useMemo(() => {
    const workouts = [...p.workouts].reverse().map((w) => ({ start: w.start_time, end: w.end_time, parts: p.parts[w.id], exercises: w.exercises.map((e) => e.exercise_template_id) }));
    return keep(findTrophies({ workouts, capped: p.workouts.length >= MAX_WORKOUTS, history: progress.history, marks, letters, today }), had);
  }, [p.workouts, p.parts, progress, marks, letters, today, had]);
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

  // Lo ganado que aún no se ha mirado en la vitrina lleva un punto, y su pestaña también.
  const newsKey = `news:${p.username}`;
  const [news, setNews] = useState<string[]>(() => (p.demo || typeof window === "undefined" ? [] : (readRaw(newsKey)?.split(" ").filter(Boolean) ?? [])));
  const addNews = (ids: string[]) => setNews((old) => [...new Set([...old, ...ids])]);
  const seeNews = (id: string) => setNews((old) => old.filter((o) => o !== id));
  useEffect(() => {
    if (p.demo) return;
    try {
      localStorage.setItem(newsKey, news.join(" "));
    } catch {}
  }, [p.demo, newsKey, news]);
  useEffect(() => {
    if (newBand) addNews(["band"]);
  }, [newBand]);
  const firstTime = (id: Trophy) => seenTrophies?.[id] === undefined;

  // El mote del mes. En la demo no se estrena: se toca para verlo.
  const sessions = useMemo(() => nicknameSessions(p.workouts, p.kinds), [p.workouts, p.kinds]);
  const nickname = useMemo(() => findNickname(sessions, progress.history, p.now), [sessions, progress.history, p.now]);
  const nick = useNickname(nickname);
  const rarity = nickname ? rarityOf(nickname) : undefined;
  // Mientras no se abra el diploma del mes, la etiqueta lleva un punto. En la demo se recuerda hasta recargar.
  const nickKey = `nickname:${p.username}`;
  // El día que Rupert lo entregó: la primera vez que se vio.
  const [nickDay, setNickDay] = useState(today);
  const [newNick, setNewNick] = useState(false);
  const [openNick, setOpenNick] = useState(false);
  const [askedNick, setAskedNick] = useState(false);
  if (ready && !askedNick) {
    setAskedNick(true);
    setNewNick(nickname !== null && (p.demo ? !demoNickSeen : readRaw(nickKey) !== nicknameId(nickname)));
    const [id, given] = (p.demo ? null : readRaw(`${nickKey}:day`))?.split(" ") ?? [];
    if (nickname && id === nicknameId(nickname) && /^\d{4}-\d\d-\d\d$/.test(given ?? "")) setNickDay(given);
  }
  // Los de otros meses se recalculan con el historial de Hevy: no hace falta guardar nada.
  const wall = useMemo(() => {
    const months = pastNicknames(sessions, progress.history, p.now);
    if (nickname && !months.some((n) => n.month === nickname.month)) months.push(nickname);
    return byRarity(months.map((n) => {
      const now = n.month === nickname?.month;
      const [y, m] = n.month.split("-").map(Number);
      const next = new Date(y, m, 1);
      const end = Math.min(next.getTime() - 1, p.now);
      return { nickname: n, now, day: now ? nickDay : dayKey(next), streak: getStreak(dates.filter((d) => Date.parse(d) <= end), marks, phase, false, end).weeks };
    }));
  }, [sessions, progress.history, p.now, nickname, nickDay, dates, marks, phase]);
  const closeNick = () => {
    setNewNick(false);
    setOpenNick(false);
    if (p.demo) demoNickSeen = true;
    if (p.demo || !nickname) return;
    try {
      localStorage.setItem(nickKey, nicknameId(nickname));
      localStorage.setItem(`${nickKey}:day`, `${nicknameId(nickname)} ${nickDay}`);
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
  // El simulador empieza de cero, y plegado, cada vez que se sale de su pestaña.
  const [visit, setVisit] = useState(0);
  const [asking, setAsking] = useState(false);
  const [choosing, setChoosing] = useState(p.open === "phase");
  const upcoming = nextTrip(marks, today);
  const travelling = marks[today] === "holiday" ? upcoming : null;

  /** Cada pestaña empieza por arriba. */
  function go(to: Tab, top = 0) {
    setTab(to);
    setDraft(null);
    setSimulated(simLimit);
    if (tab === "Train") setVisit(visit + 1);
    // La cinta nueva se ve al entrar, sin tocarla.
    if (tab === "Trophies" && to !== tab) seeNews("band");
    setAsking(false);
    setChoosing(false);
    scrollTo({ top, behavior: "instant" });
  }

  // En el móvil, las otras pestañas esperan ya pintadas para que deslizar sea inmediato.
  const pages = usePages(ready, tab, [marks, phase, injured, note, unit, lang, alerts, start, oldLetters, trophies, nickDay, newNick, news, visit, asking, choosing]);
  useSwipe({
    at: TABS.findIndex(({ name }) => name === tab),
    // Un viaje a medio elegir se perdería con un gesto sin querer.
    locked: !pages.waiting || draft !== null,
    go: (index, top) => go(TABS[index].name, top),
  });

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

  useEffect(() => {
    if (ready && p.open === "phase") show("phase", "start");
  }, [ready, p.open]);

  /** Vuelta antes de tiempo: los días que ya pasaron siguen siendo vacaciones. */
  function backEarly(trip: Trip) {
    const spent = daysFrom(trip.from, today);
    changeMarks(setTrip(marks, spent > 0 ? { from: trip.from, days: spent } : null, trip));
    setDraft(null);
  }

  const away = marks[today] === "holiday" || marks[today] === "sick";
  const off = goal !== null && counted >= goal.limit && !away;
  const another = !off && wantsAnother(note, lastDay);

  function planned() {
    const trained = new Set(p.workouts.map((w) => dayKey(new Date(w.start_time))));
    const days = emptyRun(today, trained, lastDay, today).filter((k) => !marks[k]);
    changeMarks(setMarks(marks, days, "rest"));
  }

  // En el simulador, el gato reacciona al día que se está mirando.
  const day = simulated ?? simLimit;
  const imagining = simLimit !== null && day !== null && day >= simLimit && day > p.days;
  const level = off ? breakLevel(counted, goal!.limit) : 0;
  const moodAt = (level: number): Mood => (injured || marks[today] === "sick" ? "injured" : level > 0 ? SAD[level - 1] : marks[today] === "holiday" ? "away" : "happy");
  const mood = moodAt(level);
  // Si se ha parado, lo que toca es volver: la pestaña de entreno enseña eso y no la próxima sesión.
  const stopped = off || mood === "injured";
  // Con una lesión, o sin entrenos que se puedan clasificar, no hay próxima sesión.
  const turn = useMemo(() => {
    const group = whoseTurn(p.workouts, p.kinds, p.now)?.groups[0].group;
    const plan = group && planNext({ workouts: p.workouts, kinds: p.kinds, assisted: p.assisted, worked: p.worked }, group, active?.kind ?? "keep", unit, p.now);
    return plan ? { group, minutes: plan.minutes } : null;
  }, [p.workouts, p.kinds, p.assisted, p.worked, p.now, active?.kind, unit]);
  // Tras unas vacaciones, una lesión o un descanso largo no hay culpa, pero el cuerpo también ha parado: se vuelve igual de poco a poco.
  const gone = timeAway(p.days, lastDay, today, marks);
  const reason = injured ? "sick" : gone.reason;
  const returning = learned !== null && !stopped && gone.days >= Math.max(COME_BACK, learned.limit) && p.comeback.length > 0;
  const daysAway = returning ? gone.days : p.days;
  // Hasta el primer entreno, el gato lleva lo que llevaba en ese parón.
  const outfit: Mood = reason === "holiday" ? "away" : reason === "sick" ? "injured" : "happy";
  const hasNext = mood !== "injured" && learned !== null && turn !== null;
  // La sesión de vuelta que espera en Entreno: qué grupo es y con cuánto peso, si lleva peso.
  const easy = useMemo(() => {
    const first = p.comeback[0];
    if (!(off || returning) || !first) return null;
    const lifts = first.exercises.some((e) => !p.assisted.includes(e.exercise_template_id) && e.sets.some((s) => s.weight_kg));
    const cut = learnedCut(lessons(p.workouts, p.assisted), daysAway);
    return { kind: p.kinds[first.id] ?? "mixed", share: lifts ? 100 - cut : null, there: p.easy?.workout === first.id && p.easy.cut === cut && p.easy.unit === unit };
  }, [off, returning, p.comeback, p.kinds, p.assisted, p.workouts, p.easy, unit, daysAway]);
  // Los próximos días que le tocaría entrenar. Parado o de viaje no se propone nada.
  const showComing = learned !== null && mood === "happy" && !returning && !draft;
  const coming = useMemo(() => {
    if (!showComing) return new Map<string, Group>();
    const most = active?.kind === "busy" ? (monday: string) => targetForWeek(phase, monday, goals.get(monday) ?? learned?.usual ?? 0) : undefined;
    return forecast(p.workouts, p.kinds, { now: p.now, goal: learned!.usual, gap: getRhythm(dates)?.usualGap ?? null, busy: (key) => key in marks, most });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showComing, p.workouts, p.kinds, p.now, dates, marks, phase, goals, learned?.usual, active?.kind]);
  const imagined = moodAt(imagining ? breakLevel(day!, simLimit!) : level);
  // El cielo cuenta cómo vas: sol, atardecer, lluvia, amanecer…
  const skyOf = (tab: Tab) => {
    const shown = tab === "Train" && (stopped || asking) ? imagined : mood;
    return SKIES[shown === "happy" && look === "sunrise" ? "back" : shown];
  };
  const sky = skyOf(tab);
  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.sky = sky;
    return () => void delete document.documentElement.dataset.sky;
  }, [ready, sky]);
  const room = ROOMS[tab];
  useEffect(() => {
    if (!ready || !room) return;
    document.documentElement.dataset.room = room;
    return () => void delete document.documentElement.dataset.room;
  }, [ready, room]);
  // Las salas se cargan de antemano, para que no parpadeen al cambiar de pestaña.
  useEffect(() => {
    const timer = setTimeout(() => Object.values(ROOMS).forEach((name) => (new Image().src = `/room-${name}.webp`)), 800);
    return () => clearTimeout(timer);
  }, []);
  const say = t.says;
  // En un parón, el mote de Inicio lo dice. El de verdad sigue en el diploma y en Trofeos.
  const shownNick = off && nickname ? [t.nick.ranks[nickname.rank], t.nick.bodies[nickname.body][nickname.name], t.nick.missing].join(" ") : nick;
  const last = t.last(p.days);
  const until = (key: string) => f.shortDay(new Date(`${key}T12:00`));
  const usually = p.pace !== null && known ? say.usually(f.oneDecimal(p.pace)) : learned ? say.aiming(learned.usual) : "";

  function message(): { title: string; text: string } {
    if (healed) return say.healed;
    if (mood === "injured") return say.injured;
    if (!goal) return t.start;
    if (travelling) {
      const back = new Date(`${shiftDay(travelling.from, travelling.days)}T12:00`);
      return { title: say.holiday.title, text: say.holiday.text(f.longDay(back)) };
    }
    if (off) {
      const aim = active ? say.aiming(active.days) : usually;
      const context = level === 1 ? aim : level === 2 ? say.off.long : say.off.longest;
      return { title: say.off.title[level - 1](counted), text: context };
    }
    if (returning && (reason === "holiday" || reason === "sick")) return { title: say.returned[reason], text: "" };
    if (ready && look === "sunrise") return { title: say.back.title, text: say.back.text };
    if (active?.kind === "busy") {
      return { title: say.busy.title(active.days), text: `${say.busy.week(thisWeek, active.days)} ${say.busy.back(until(active.until!))}` };
    }
    if (counted < p.days) return { title: say.explained.title, text: `${last} ${say.explained.text}` };
    // Quien progresa con los días de siempre no va camino de ningún número nuevo.
    if (active?.kind === "build" && active.days > active.before.usual) {
      return { title: thisWeek >= active.days ? say.build.done : say.build.title(active.days), text: `${say.build.week(thisWeek)} ${last}` };
    }
    return { title: say.rhythm.title, text: "" };
  }
  const { title, text } = message();
  const [why, setWhy] = useState(false);
  function openPhase() {
    go("Train");
    setChoosing(true);
    show("phase", "start");
  }
  const excuses = (
    <>
      {!injured && mood !== "injured" && !draft && <Excuse icon="trip" onClick={planTrip}>{upcoming ? t.replies.changeTrip : t.replies.away}</Excuse>}
      {travelling && !injured && !draft && <Excuse icon="back" onClick={() => backEarly(travelling)}>{t.replies.early}</Excuse>}
      {injured ? <Excuse icon="check" onClick={recovered}>{t.replies.cleared}</Excuse> : mood !== "injured" && <Excuse icon="cross" onClick={() => changeInjured(true)}>{t.replies.injured}</Excuse>}
      {healed && <Excuse icon="cross" onClick={stillInjured}>{t.replies.stillInjured}</Excuse>}
    </>
  );
  const tellHurt = (yes: boolean) => {
    if (!yes && healed) changeMarks(marks);
    changeInjured(yes);
  };
  const whatIf = simLimit !== null && (
    <WhatIf
      key={visit}
      now={p.now}
      daysOff={p.days}
      limit={simLimit}
      muscles={(p.muscles ?? []).map(({ name, days, limit }) => ({ name: muscleName(t, name), days, limit }))}
      workouts={p.comeback}
      history={p.workouts}
      assisted={p.assisted}
      unit={unit}
      onUnit={changeUnit}
      injured={injured}
      onInjured={tellHurt}
      onDay={setSimulated}
      cat={<Mascot mood={imagined} band={look} coat={coat} />}
      alone={stopped || returning}
      demo={p.demo}
    />
  );
  const count = `${streak.weeks}${streak.open && p.workouts.length >= MAX_WORKOUTS ? "+" : ""}`;
  const card: Card = { look, coat, pose, weeks: count, label: t.streak.weeks(streak.weeks), name: p.demo || !p.username ? "" : `@${p.username}`, nick, rarity };

  return (
    <>
      {seenTrophies && fresh[0] ? (
        <TrophyStage
          key={fresh[0]}
          id={fresh[0]}
          earned={trophies}
          party
          again={seenTrophies[fresh[0]] !== undefined}
          left={fresh.length - 1 + (rise ? 1 : 0)}
          onClose={() => {
            if (firstTime(fresh[0])) addNews([fresh[0]]);
            setSeenTrophies({ ...seenTrophies, [fresh[0]]: trophies[fresh[0]] });
          }}
          onSee={() => go("Trophies")}
          onSkip={() => { addNews(fresh.filter(firstTime)); setSeenTrophies(trophies); if (rise) endRise(); }}
        />
      ) : seenTrophies && rise ? (
        <LevelStage key={rise} rise={rise} progress={{ ...progress, coat }} onClose={endRise} onSee={touring ? undefined : () => go("Trophies")} />
      ) : touring && (
        <Tour
          skip={[...(p.demo || p.alerts ? [] : ["alerts" as const]), ...(learned === null ? ["train" as const] : [])]}
          onTab={(to) => {
            setTab(to);
            setDraft(null);
            setSimulated(simLimit);
          }}
          onClose={() => {
            setTouring(false);
            setTab("Home");
            scrollTo({ top: 0, behavior: "instant" });
          }}
        />
      )}
      {nickname && openNick && (
        <NicknameStage earned={{ nickname, streak: streak.weeks, day: nickDay, now: true }} party={newNick} onClose={closeNick} />
      )}
      {reading && (
        <LetterStage
          mode="read"
          note={reading}
          onOpened={() => note && changeNote({ text: note.text, date: note.date, weeks: note.weeks, read: today })}
          onSession={() => {
            setReading(null);
            go("Train");
          }}
          onClose={() => setReading(null)}
        />
      )}
      <nav className="tabs" aria-label={t.sections} data-pill={pages.waiting ? "" : undefined}>
        {pages.waiting && <i className="pill" aria-hidden="true" />}
        {TABS.map(({ name, icon }) => (
          <button key={name} aria-current={tab === name ? "page" : undefined} onClick={() => go(name)}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={icon} />
            </svg>
            {t.tabs[name]}
            {ready && name === "Trophies" && news.length > 0 && tab !== "Trophies" && <i className="dot"><span className="sr-only">{t.trophies.fresh}</span></i>}
          </button>
        ))}
      </nav>

      <div className="pages">
        <Page {...pages.of("Home")} room={ROOMS["Home"]} sky={skyOf("Home")}>
          <section className="scene">
            <div className="says">
              {ready && nick && (
                <button className="nick" data-tier={off ? "common" : rarity} onClick={() => setOpenNick(true)}>
                  <span className="sr-only">{newNick ? t.nick.fresh : `${t.nick.title}:`} </span>
                  {/* La etiqueta va siempre pegada a la última palabra, aunque el mote ocupe dos líneas. */}
                  {shownNick.replace(/\S+$/, "")}<span>{shownNick.match(/\S+$/)}<Tag fresh={newNick} /></span>
                </button>
              )}
              <h1>{title}</h1>
              {text && <p>{text}</p>}
              {ready && !goal && !injured && mood !== "injured" && <DaysPicker days={null} onDays={changeStart} />}
              {ready && goal && !known && <Learning week={week} />}
              {ready && hasNext && mood === "happy" && !off && !returning && !draft && (
                <button className="turn-next" onClick={() => go("Train")}>
                  <i className="plate" data-kind={turn.group} aria-hidden="true" />
                  <span><b>{(lastDay === today ? t.next.later : t.next.today)(t.kinds[turn.group])}</b>{turn.minutes > 0 && `, ${t.next.minutes(turn.minutes)}`}</span>
                  <Chevron />
                </button>
              )}
              {((off && !injured) || (returning && mood === "happy" && !draft && ready)) && (
                <button className="turn-next" onClick={() => go("Train")}>
                  {easy && easy.kind !== "mixed" && <i className="plate" data-kind={easy.kind} aria-hidden="true" />}
                  <span><b>{easy && easy.kind !== "mixed" ? t.next.easy(t.kinds[easy.kind]) : t.replies.easy}</b>{easy?.share && `, ${t.next.at(easy.share)}`}</span>
                  <Chevron />
                </button>
              )}
              {off && !injured && easy?.there && (
                <p className="in-hevy"><Done />{t.next.inHevy}</p>
              )}
              <div className="replies">
                {off && !injured ? (
                  <>
                    <button className="excuse" aria-expanded={why} aria-controls="why" onClick={() => setWhy(!why)}>{t.more.why}</button>
                  </>
                ) : (
                  <>
                    {excuses}
                    {ready && mood === "happy" && (!note || another) && !draft && <Excuse icon="pen" onClick={() => show("note")}>{t.note.write}</Excuse>}
                  </>
                )}
                {/* En iPhone el aviso no trae botones: quien llega desde uno puede apagarlos aquí mismo. */}
                {p.open === "push" && on && (
                  <button onClick={async () => (await stopAlerts()) && setAlerts({ ...alerts, push: false, email: null, confirmed: false })}>{t.alerts.stop}</button>
                )}
              </div>
              {off && !injured && why && (
                <div id="why" className="card excuses popped">
                  <Beak of="why" />
                  <div className="replies">
                    <button className="excuse" onClick={planned}>{t.replies.planned}</button>
                    {active?.kind !== "busy" && <button className="excuse" onClick={openPhase}>{t.replies.busy}</button>}
                    {excuses}
                  </div>
                  <p>{say.off.unlogged}</p>
                </div>
              )}
              {off && note && (
                <Envelope onOpen={() => setReading(note)} />
              )}
            </div>
            <div className="cat">
              <Mascot mood={returning && mood === "happy" ? outfit : mood} band={ready ? look : "white"} coat={ready ? coat : "gray"} pose={ready ? pose : "press"} waiting={!ready} />
            </div>
          </section>
          {ready && (
            <div className="home">
              <StreakCard streak={streak} best={best} count={count} card={off ? null : card} />
              {!note || another ? (
                <NoteCard onNote={sealLetter} onLater={note ? () => changeNote({ ...note, asked: true }) : undefined} today={today} weeks={streak.weeks} saved={on} />
              ) : justKept && <p className="note-kept" role="status"><strong>{t.note.kept}</strong> {t.note.keptText}</p>}
            </div>
          )}
          {(p.demo || p.alerts) && ready && <Alerts alerts={alerts} onAlerts={setAlerts} saved={{ marks, phase, injured, note, start, unit }} days={counted} showNote={Boolean(p.demo || off)} demo={p.demo} />}
          {!p.demo && ready && <Install place="card" />}
        </Page>
        {!ready && tab !== "Home" && <div className="card pad loading" role="status">{t.loading}</div>}
        {ready && (
          <>
        <Page {...pages.of("Train")} room={ROOMS["Train"]} sky={skyOf("Train")}>
          {learned === null || simLimit === null ? (
            <AskDays onDays={changeStart} />
          ) : (
            <>
              <div className="board train">
                <section id="phase" className="card pad session next">
                  <Goal now={p.now} phase={phase} onPhase={(next) => changePhase(today === monday && progress.done > 0 && learned ? keepWeek(next, phase, monday, goals.get(monday) ?? learned.usual, learned) : next)} learned={goal && !active ? goal : learned} start={known ? null : start} onStart={changeStart} open={choosing} onOpen={setChoosing} />
                  {hasNext && !stopped && !returning && <Next key={p.workouts[0].id} now={p.now} workouts={p.workouts} kinds={p.kinds} worked={p.worked} fresh={p.fresh} assisted={p.assisted} mode={active?.kind ?? "keep"} unit={unit} onUnit={changeUnit} username={p.username} demo={p.demo} />}
                  {(stopped || returning) && p.comeback.length > 0 && (
                    <Session
                      day={daysAway} workouts={p.comeback} history={p.workouts} assisted={p.assisted} unit={unit} onUnit={changeUnit}
                      hurt={injured} onHurt={tellHurt} demo={p.demo} inHevy={p.easy}
                      lead={{
                        text: injured ? <p className="off-for" data-calm="">{t.session.after.sick(gone.days)}</p> : returning ? <><p className="off-for" data-calm="">{reason ? t.session.after[reason](daysAway) : t.whatIf.off(daysAway)}</p><p>{reason === "sick" ? t.session.careful : t.session.calm}</p></> : p.days >= simLimit && <><p className="off-for">{t.whatIf.off(p.days)}</p><p>{["slipping", "likely"].includes(stageAt(p.days, simLimit)) ? t.session.slowly : t.whatIf.stages.longer.title}</p></>,
                        cat: <Mascot mood={mood === "injured" ? "injured" : returning ? outfit : "happy"} band={look} coat={coat} />,
                      }}
                    />
                  )}
                </section>
              </div>
              <button className="card fold" aria-expanded={asking} onClick={() => { setAsking(!asking); setSimulated(simLimit); }}>{stopped || returning ? t.whatIf.foldOff : t.whatIf.fold}</button>
              {asking && whatIf}
            </>
          )}
        </Page>
        <Page {...pages.of("Calendar")} room={ROOMS["Calendar"]} sky={skyOf("Calendar")}>
          <Calendar now={p.now} workouts={p.workouts} kinds={p.kinds} usual={goal?.usual ?? null} targetOf={(from) => targetForWeek(phase, from, goals.get(from) ?? learned?.usual ?? 0)} gaps={p.gaps} coming={coming} unit={unit} onUnit={changeUnit} marks={marks} onMarks={changeMarks} draft={draft} onDraft={setDraft}>
            <Muscles workouts={p.workouts} worked={p.worked} now={p.now} failed={p.muscles === null} />
          </Calendar>
        </Page>
        <Page {...pages.of("Trophies")} room={ROOMS["Trophies"]} sky={skyOf("Trophies")}>
          <BandCard look={look} progress={progress} isNew={newBand || news.includes("band")} bang={news.includes("band")} newCoat={newCoat || risen?.coat === true} coat={coat} ask={learned === null} />
          <Trophies earned={trophies} nick={nick} rarity={rarity} news={news} onSeen={seeNews} />
          <NicknameWall list={wall} onSeen={closeNick} />
          <LetterBox letters={readLetters} onRemove={(letter) => (letter === note ? changeNote(null) : changeOldLetters(oldLetters.filter((l) => l !== letter)))} />
        </Page>
          </>
        )}
      </div>
    </>
  );
}

const ICONS = {
  trip: "M5 8h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1ZM9 8V5h6v3M8.5 8v11M15.5 8v11",
  cross: "M9 4h6v5h5v6h-5v5H9v-5H4V9h5Z",
  pen: "M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19ZM13.5 7l3.5 3.5",
  check: "m5 12.5 4.5 4.5L19 7.5",
  back: "M9 7 4 12l5 5M4 12h11a5 5 0 0 1 5 5v1",
};

/** Lo que se le cuenta a Rupert: un viaje, una lesión, que ya está todo bien. */
const Chevron = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3l5 5-5 5" /></svg>
);

function Excuse({ icon, onClick, children }: { icon: keyof typeof ICONS; onClick: () => void; children: React.ReactNode }) {
  return (
    <button className="excuse" onClick={onClick}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[icon]} /></svg>
      {children}
    </button>
  );
}

/** Cuántas series lleva cada músculo a la semana, del que menos al que más. */
const SHORT = 5;
function Muscles({ workouts, worked, now, failed }: { workouts: View["workouts"]; worked: View["worked"]; now: number; failed: boolean }) {
  const { t } = useLang();
  const list = useMemo(() => balanceOf(workouts, worked, now).sort((a, b) => a.weekly - b.weekly || (b.days ?? Infinity) - (a.days ?? Infinity)), [workouts, worked, now]);
  if (failed) return <p className="card pad muscles">{t.muscleTab.failed}</p>;
  // A quien acaba de empezar, una lista de ceros no le dice nada.
  if (workouts.length < 4 || daysSince(workouts.at(-1)!.start_time, now) < 14) return null;
  const bar = (b: Balance) => (
    <div key={b.muscle} className="muscle" data-weekly="" data-kind={b.muscle === "Core" ? "core" : kindOf(b.muscle)} data-overdue={b.level === "ok" ? undefined : ""} data-late={b.level === "none" || b.level === "late" ? "" : undefined}>
      <span>{muscleName(t, b.muscle)}</span>
      <div className="meter" aria-hidden="true"><i style={{ width: `${Math.min(100, (b.weekly / (MINIMUM * 4)) * 100)}%` }} /></div>
      <b>{Math.round(b.weekly)}</b>
      <span className="when">{b.days === null ? t.muscleTab.never : t.ago(b.days)}</span>
    </div>
  );
  return (
    <section className="muscles" aria-labelledby="muscles-title">
      <h2 id="muscles-title">{t.muscleTab.title}</h2>
      <p className="muted small">{t.muscleTab.intro}</p>
      <div className="muscle-groups">{list.slice(0, SHORT).map(bar)}</div>
      <More label={t.more.muscles}>
        <div className="muscle-groups">{list.slice(SHORT).map(bar)}</div>
        <p className="muted small">{t.muscleTab.half}</p>
      </More>
    </section>
  );
}
