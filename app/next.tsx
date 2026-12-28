"use client";

import { useMemo, useState } from "react";
import type { Unit } from "@/lib/comeback";
import type { Fresh } from "@/lib/fresh";
import type { HevyWorkout } from "@/lib/hevy";
import type { Kind, Worked } from "@/lib/muscles";
import { planNext, tipFor, whoseTurn, type Group, type Mode, type NextExercise } from "@/lib/next";
import { Dose, Line } from "./dose";
import { useLang } from "./lang";
import { More } from "./more";
import { useSave } from "./save";
import { UnitToggle } from "./unit";

type Props = {
  now: number; workouts: HevyWorkout[]; kinds: Record<string, Kind>; worked: Record<string, Worked>; fresh: Fresh; assisted: string[];
  mode: Mode; unit: Unit; onUnit: (unit: Unit) => void; demo?: boolean;
};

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

/** Qué entrenar la próxima vez, según lo que toca y la fase. Se puede cambiar de grupo y guardar en Hevy. */
export function Next({ now, workouts, kinds, worked, fresh, assisted, mode, unit, onUnit, demo }: Props) {
  const { t, f, lang } = useLang();
  const n = t.next;
  const turn = useMemo(() => whoseTurn(workouts, kinds, now), [workouts, kinds, now]);
  const [chosen, setChosen] = useState<Group | null>(null);
  const group = chosen ?? turn?.groups[0].group ?? "full";
  const tip = useMemo(() => tipFor({ workouts, kinds, assisted, worked, fresh }, group, mode, unit, now), [workouts, kinds, assisted, worked, fresh, group, mode, unit, now]);
  // Añadido solo a la sesión de ese grupo: al mirar otra, se empieza de nuevo.
  const [addedTo, setAddedTo] = useState<Group | null>(null);
  const added = tip !== null && addedTo === group;
  const [resetIn, setResetIn] = useState<Group | null>(null);
  const reset = resetIn === group;
  const plan = useMemo(() => planNext({ workouts, kinds, assisted }, group, mode, unit, now, added ? tip : null, reset), [workouts, kinds, assisted, group, mode, unit, now, added, tip, reset]);
  // La flecha sale solo al cambiar lo que se quiere: esta sesión acaba de cambiar con ello.
  const [drawn, setDrawn] = useState({ mode, times: 0 });
  if (drawn.mode !== mode) setDrawn({ mode, times: drawn.times + 1 });
  const { status, saved, save } = useSave("/api/next", { group, mode, unit, lang, tip: added, reset }, demo);
  if (!turn || !plan) return null;

  const first = turn.groups[0].group;
  const muscle = (m: string) => (t.muscles as Record<string, string>)[m] ?? m;
  const muscles = [...new Set(plan.exercises.flatMap((e) => worked[e.exercise_template_id]?.main ?? (e.change === "new" && tip ? tip.muscle : [])))].map(muscle);
  const errors: Record<string, string> = t.session.errors;

  /** De dónde sale lo que se propone, comparado con la última vez. */
  function before(e: NextExercise) {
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
        <div className="next-title"><h2>{n.title}</h2>{drawn.times > 0 && <Marker key={drawn.times} />}</div>
        {turn.groups.length > 1 && (
          <div className="turns" role="group" aria-label={n.choose}>
            {turn.groups.map(({ group: g }) => (
              <button key={g} data-kind={g} aria-pressed={g === group} onClick={() => setChosen(g)}>
                <strong>{t.kinds[g]}</strong>
                {g === first && <em>{n.turn}</em>}
              </button>
            ))}
          </div>
        )}
        {mode === "busy" && <p>{n.short}</p>}
        {plan.back && <p className="way"><strong>{n.back(plan.back.step, plan.back.of)}</strong> {n.backWhy}</p>}
      </div>
      <div>
        <div className="next-units"><p>{n.info(plan.exercises.length, plan.minutes)}</p><UnitToggle unit={unit} onUnit={onUnit} /></div>
        <p className="muted small key">{t.dose.key}</p>
        <ul className="plan">
          {plan.exercises.map((e) => (
            <Line
              key={e.exercise_template_id}
              title={e.title}
              why={before(e)}
              sets={e.sets}
              unit={unit}
              weight={HEAVIER.includes(e.change ?? "") && (e.weightBefore || e.change === "ready") ? "up" : DOWN.includes(e.change ?? "") ? "down" : undefined}
              reps={UP.includes(e.change ?? "") ? "up" : undefined}
            />
          ))}
        </ul>
        {/* El músculo olvidado y lo que está atascado. El porqué, al tocar. */}
        {plan.stuck && (
          <div className="tip" data-added={reset ? "" : undefined}>
            <p><strong>{plan.stuck.title}</strong>: {n.stuck(plan.stuck.weeks)}</p>
            <More label={n.stuckWhat}><p>{n.stuckHow(f.weight(plan.stuck.kg, unit), plan.stuck.reps)}</p></More>
            <button onClick={() => setResetIn(reset ? null : group)}>{reset ? n.undo : n.use}</button>
          </div>
        )}
        {tip && (
          <div className="tip" data-added={added ? "" : undefined}>
            <p><strong>{n.tip}</strong> {tip.exercise.title}{tip.exercise.change === "new" && <span className="muted">{n.fresh}</span>}</p>
            <More label={n.tipWhat}><p>{n.tipWhy(`${muscle(tip.muscle)} ${tip.sets}`, `${muscle(tip.top)} ${tip.topSets}`)}</p>{!added && <Dose sets={tip.exercise.sets} unit={unit} />}</More>
            <button onClick={() => setAddedTo(added ? null : group)}>{added ? n.remove : n.add}</button>
          </div>
        )}
        <button className="button" onClick={save} disabled={status.kind === "saving" || saved}>
          {status.kind === "saving" ? t.session.saving : saved && !demo ? t.session.saved : t.session.save}
        </button>
        <p className="muted small" role="status">
          {saved ? (demo ? t.demo.saved : t.session.savedAs(n.routineTitle(t.kinds[group]))) : status.kind === "error" ? (errors[status.error ?? ""] ?? t.session.failed) : null}
        </p>
        <More label={n.whySession}>
          <p>
            <strong>{t.kinds[group]}</strong>{muscles.length > 0 && `: ${muscles.join(", ")}`}. {group === first && turn.groups.length > 1 && (turn.after ? n.after(lang === "de" ? t.kinds[turn.after] : t.kinds[turn.after].toLowerCase()) : n.rested)}{" "}
            {plan.alternates ? n.rotate(f.shortDay(new Date(plan.from))) : n.from(f.shortDay(new Date(plan.from)))}
          </p>
          <p className="muted small">{n.note}</p>
        </More>
      </div>
    </>
  );
}
