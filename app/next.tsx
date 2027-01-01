"use client";

import { useMemo, useState } from "react";
import type { Unit } from "@/lib/comeback";
import type { Fresh } from "@/lib/fresh";
import type { HevyWorkout } from "@/lib/hevy";
import type { Kind, Worked } from "@/lib/muscles";
import { another, build, NO_EDITS, type Built, type Edits } from "@/lib/builder";
import { adviceFor, exerciseFor, missingPart, starterFor } from "@/lib/gaps";
import { exerciseName } from "@/lib/names";
import { whoseTurn, type Group, type Mode, type NextExercise } from "@/lib/next";
import { amount, Dose, Line } from "./dose";
import { useLang } from "./lang";
import { More } from "./more";
import { useSave } from "./save";
import { UnitToggle } from "./unit";

type Props = {
  now: number; workouts: HevyWorkout[]; kinds: Record<string, Kind>; worked: Record<string, Worked>; fresh: Fresh; assisted: string[];
  mode: Mode; unit: Unit; onUnit: (unit: Unit) => void; username: string; demo?: boolean;
};

/** Días que se calla un «no me interesa». */
const QUIET = 30;

const UP = ["more", "weak"];
const HEAVIER = ["ready", "back"];
const DOWN = ["rusty", "tough", "reset"];

/** Una flecha a rotulador: lo que se elige arriba cambia esta sesión. Se dibuja al elegir. */
const Marker = () => (
  <svg className="marker" viewBox="0 0 120 112" width="76" height="71" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path pathLength="1" strokeWidth="7" d="M101 7c3 13 4 27 1 40-5 22-27 34-52 37-10 1.3-20 1.2-31 .4" />
    <path pathLength="1" strokeWidth="7" d="M41 62C33 70 25 77 16 84c10 5 20 10 28 18" />
  </svg>
);

/** Lo que no le interesa, para no repetirlo en un mes. En la demo se olvida al recargar. */
function useQuiet(username: string, now: number, demo?: boolean) {
  const [said, setSaid] = useState<string[]>([]);
  const key = (what: string) => `quiet:${username}:${what}`;
  const quiet = (what: string) => {
    if (said.includes(what)) return true;
    if (demo || typeof window === "undefined") return false;
    try {
      return now - Number(localStorage.getItem(key(what)) ?? 0) < QUIET * 86_400_000;
    } catch {
      return false;
    }
  };
  const hush = (what: string) => {
    setSaid([...said, what]);
    if (demo) return;
    try {
      localStorage.setItem(key(what), String(Date.now()));
    } catch {}
  };
  return { quiet, hush, said };
}

/** Qué entrenar la próxima vez, según lo que toca y la fase. Se puede cambiar de día, tocar cada ejercicio y guardar en Hevy. */
export function Next({ now, workouts, kinds, worked, fresh, assisted, mode, unit, onUnit, username, demo }: Props) {
  const { t, f, lang } = useLang();
  const n = t.next;
  const { quiet, hush, said } = useQuiet(username, now, demo);
  const turn = useMemo(() => whoseTurn(workouts, kinds, now), [workouts, kinds, now]);
  const [chosen, setChosen] = useState<Group | null>(null);
  const data = useMemo(() => ({ workouts, kinds, assisted, worked, fresh }), [workouts, kinds, assisted, worked, fresh]);
  // Lo que casi no entrena. Con «No me interesa» no se vuelve a decir en un mes.
  const lack = useMemo(() => missingPart(data, mode, now), [data, mode, now]);
  const missing = lack && !quiet(lack.part) ? lack : null;
  const groups: Group[] = useMemo(() => {
    const own = turn?.groups.map((g) => g.group) ?? [];
    return missing && !own.includes(missing.part) && starterFor(data, missing.part, unit, now) ? [...own, missing.part] : own;
  }, [turn, missing, data, unit, now]);
  const group = chosen && groups.includes(chosen) ? chosen : groups[0] ?? "full";
  // Lo que ha tocado, aparte para cada día: al mirar otro y volver, sigue igual.
  const [touched, setTouched] = useState<Partial<Record<Group, Edits>>>({});
  const edits = touched[group] ?? NO_EDITS;
  const edit = (next: Partial<Edits>) => setTouched({ ...touched, [group]: { ...edits, ...next } });
  const plan = useMemo(() => build(data, group, mode, unit, now, edits), [data, group, mode, unit, now, edits]);
  const skip = Object.keys(t.muscles).filter(quiet).join();
  const advice = useMemo(() => {
    const start = build(data, group, mode, unit, now);
    return start && adviceFor(data, group, start, mode, now, skip.split(","));
  }, [data, group, mode, unit, now, skip]);
  const [pick, setPick] = useState(0);
  // La flecha sale solo al cambiar lo que se quiere: esta sesión acaba de cambiar con ello.
  const [drawn, setDrawn] = useState({ mode, times: 0 });
  if (drawn.mode !== mode) setDrawn({ mode, times: drawn.times + 1 });
  const { status, saved, save } = useSave("/api/next", { group, mode, unit, lang, edits, starter: plan?.starter }, demo);
  if (!turn || !plan) return null;

  const first = turn.groups[0].group;
  const muscle = (m: string) => (t.muscles as Record<string, string>)[m] ?? m;
  const inText = (m: string) => (lang === "de" ? muscle(m) : muscle(m).toLowerCase());
  const muscles = [...new Set(plan.exercises.flatMap((e) => worked[e.exercise_template_id]?.main ?? []))].map(muscle);
  const errors: Record<string, string> = t.session.errors;
  const name = (e: NextExercise) => (e.change === "new" ? exerciseName(e.exercise_template_id, e.title, lang) : e.title);

  // Un consejo cada vez: el día que no entrena, lo que le falta a este, el ejercicio atascado o lo que va corto.
  // Con uno ya añadido, o si acaba de decir que no, no se insiste con otro.
  const stuck = plan.stuck && !edits.swap[plan.stuck.id] && !edits.drop.includes(plan.stuck.id) ? plan.stuck : null;
  const free = advice && edits.add.length === 0 && said.length === 0 ? advice : null;
  const show = missing && group === missing.part ? "lack" : edits.soft && stuck ? "stuck" : free?.urgent ? "advice" : stuck ? "stuck" : free ? "advice" : null;
  const offered = show === "advice" ? exerciseFor(data, free!.options[pick % free!.options.length], mode, unit, now) : null;

  function headline(a: NonNullable<typeof advice>) {
    const long = a.days !== null && a.days >= 14 ? t.trip.length(Math.floor(a.days / 7) * 7) : t.trip.length(a.days ?? 0);
    if (a.why === "dropped") return n.dropped(Math.floor(a.days! / 7));
    return a.why === "never" ? n.never(inText(a.muscle)) : a.why === "gap" ? n.gap(long, inText(a.muscle)) : n.low(muscle(a.muscle), Math.round(a.weekly));
  }
  function swapIt(e: Built["exercises"][number], to: string) {
    if (e.added) return edit({ add: edits.add.map((id) => (id === e.from ? to : id)) });
    const { [e.from]: _, ...rest } = edits.swap;
    edit({ swap: to === e.from ? rest : { ...rest, [e.from]: to } });
  }
  function takeOut(e: Built["exercises"][number]) {
    if (e.added) return edit({ add: edits.add.filter((id) => id !== e.from) });
    edit({ drop: [...edits.drop, e.from] });
  }

  /** De dónde sale lo que se propone, comparado con la última vez. */
  function before(e: Built["exercises"][number]) {
    const said = reason(e);
    if (!e.swapped && !e.instead) return said;
    const other = e.swapped ? n.insteadOf(e.swapped) : n.turnOf(e.instead!);
    // Una flecha sin explicar confunde: si cambia el peso o las repeticiones, se dice también por qué.
    return e.change ? `${other}, ${said}` : other;
  }
  function reason(e: NextExercise) {
    if (e.change === "new") return n.fresh;
    if (e.change === "back") return e.weightBefore ? n.backTo(f.weight(e.weightBefore, unit)) : n.backSets;
    if (e.change === "repeat" || e.change === "more" || e.change === "weak") return n[e.change];
    const weight = e.weightBefore ? n.was(f.weight(e.weightBefore, unit)) : "";
    if (e.change) return `${weight}, ${e.change === "ready" ? n.ready : e.change === "rusty" ? n.rusty(t.trip.length(e.days)) : e.change === "reset" ? n.reset : n.tough}`;
    return e.sets.length < e.setsBefore ? n.fewer(e.setsBefore) : n.same;
  }

  return (
    <>
      <div>
        <div className="next-title"><h2>{n.title}{drawn.times > 0 && <Marker key={drawn.times} />}</h2><UnitToggle unit={unit} onUnit={onUnit} /></div>
        <p className="muted small next-size">{n.size(plan.exercises.length, plan.minutes)}</p>
        {groups.length > 1 && (
          <div className="turns" role="group" aria-label={n.choose}>
            {groups.map((g) => (
              <button key={g} data-kind={g} aria-pressed={g === group} onClick={() => setChosen(g)}>
                <strong>{t.kinds[g]}</strong>
                {g === first ? <em>{n.turn}</em> : g === missing?.part && <em>{n.lack}</em>}
              </button>
            ))}
          </div>
        )}
        {mode === "busy" && <p>{n.short}</p>}
        {plan.back && <p className="way"><strong>{n.back(plan.back.step, plan.back.of)}</strong> {n.backWhy}</p>}
      </div>
      <div>
        <ul className="plan">
          {plan.exercises.map((e) => {
            const other = another(data, plan, e.from, now);
            return (
              <Line
                key={e.from}
                title={name(e)}
                why={before(e)}
                sets={e.sets}
                unit={unit}
                free={e.free ? n.youPick : undefined}
                weight={HEAVIER.includes(e.change ?? "") && (e.weightBefore || e.change === "ready") ? "up" : DOWN.includes(e.change ?? "") ? "down" : undefined}
                reps={UP.includes(e.change ?? "") ? "up" : undefined}
              >
                {other && <button onClick={() => swapIt(e, other)}>{n.change}</button>}
                <button onClick={() => takeOut(e)}>{n.take}</button>
              </Line>
            );
          })}
        </ul>
        {plan.dropped.map((d) => (
          <p key={d.id} className="taken small"><span>{n.taken} {d.title}</span><button className="text-button" onClick={() => edit({ drop: edits.drop.filter((id) => id !== d.id) })}>{n.undo}</button></p>
        ))}
        {show === "lack" && missing && (
          <div className="tip">
            <p><strong>{n.lack}{lang === "fr" ? "\u00a0: " : ": "}{t.kinds[missing.part]}.</strong>{plan.starter && ` ${n.starter}`}</p>
            <More label={n.tipWhat}><p>{n.tipWhy(`${t.kinds[missing.part]} ${missing.sets}`, `${t.kinds[missing.top]} ${missing.topSets}`)}</p></More>
            <button onClick={() => hush(missing.part)}>{n.notNow}</button>
          </div>
        )}
        {show === "stuck" && plan.stuck && (
          <div className="tip" data-added={edits.soft ? "" : undefined}>
            <p><strong>{plan.stuck.title}</strong>: {n.stuck(plan.stuck.weeks)}</p>
            {!edits.soft && plan.stuck.swap && <p>{n.swapFor[0]} <strong>{plan.stuck.swap.title}</strong>{n.swapFor[1]}</p>}
            <More label={n.stuckWhat}><p>{n.stuckHow(f.weight(plan.stuck.kg, unit), plan.stuck.reps)}</p></More>
            <button onClick={() => edit({ soft: !edits.soft })}>{edits.soft ? n.undo : n.use}</button>
            {!edits.soft && plan.stuck.swap && <button onClick={() => edit({ swap: { ...edits.swap, [plan.stuck!.id]: plan.stuck!.swap!.exercise_template_id } })}>{n.swap}</button>}
          </div>
        )}
        {show === "advice" && free && offered && (
          <div className="tip">
            <p><strong>{headline(free)}</strong></p>
            <p role="status">{name(offered)}, {amount(offered.sets)}{free.muscle === "Core" && group !== "core" && `, ${n.atEnd}`}{offered.change === "new" && <span className="muted">{n.fresh}</span>}</p>
            <More label={n.tipWhat}>
              <p>{n.setsWhy(`${muscle(free.muscle)} ${Math.round(free.weekly)}`, `${muscle(free.top.muscle)} ${Math.round(free.top.weekly)}`)}</p>
              <Dose sets={offered.sets} unit={unit} />
              <button className="text-button" onClick={() => hush(free.muscle)}>{n.notNow}</button>
            </More>
            <button onClick={() => edit({ add: [...edits.add, offered.exercise_template_id] })}>{n.add}</button>
            {free.options.length > 1 && <button onClick={() => setPick(pick + 1)}>{n.other}</button>}
          </div>
        )}
        <button className="button" onClick={save} disabled={status.kind === "saving" || saved || plan.exercises.length === 0}>
          {status.kind === "saving" ? t.session.saving : saved && !demo ? t.session.saved : t.session.save}
        </button>
        <p className="muted small" role="status">
          {plan.exercises.length === 0 ? n.empty : saved ? (demo ? t.demo.saved : t.session.savedAs(n.routineTitle(t.kinds[group]))) : status.kind === "error" ? (errors[status.error ?? ""] ?? t.session.failed) : null}
        </p>
        <More label={n.whySession}>
          <p>
            <strong>{t.kinds[group]}</strong>{muscles.length > 0 && `: ${muscles.join(", ")}`}. {group === first && turn.groups.length > 1 && (turn.after ? n.after(lang === "de" ? t.kinds[turn.after] : t.kinds[turn.after].toLowerCase()) : n.rested)}{" "}
            {plan.starter ? n.starterWhy : plan.alternates ? n.rotate(f.shortDay(new Date(plan.from))) : n.from(f.shortDay(new Date(plan.from)))}
          </p>
          <p className="muted small">{n.note}</p>
        </More>
      </div>
    </>
  );
}
