"use client";

import { useMemo, useState } from "react";
import type { Unit } from "@/lib/comeback";
import type { Fresh } from "@/lib/fresh";
import type { HevyWorkout } from "@/lib/hevy";
import type { Kind, Worked } from "@/lib/muscles";
import { planNext, tipFor, whoseTurn, type Group, type Mode, type NextExercise } from "@/lib/next";
import { Dose } from "./dose";
import { useLang } from "./lang";
import { More } from "./more";
import { useSave } from "./save";
import { UnitToggle } from "./unit";

type Props = {
  now: number; workouts: HevyWorkout[]; kinds: Record<string, Kind>; worked: Record<string, Worked>; fresh: Fresh; assisted: string[];
  mode: Mode; unit: Unit; onUnit: (unit: Unit) => void; demo?: boolean;
};

const UP = ["more", "weak"];
const DOWN = ["rusty", "tough", "reset"];

/** Una flecha a rotulador: lo que se elige arriba cambia esta sesión. Se dibuja al elegir. */
const Marker = () => (
  <svg className="marker" viewBox="0 0 120 112" width="76" height="71" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path pathLength="1" strokeWidth="7" d="M101 7c3 13 4 27 1 40-5 22-27 34-52 37-10 1.3-20 1.2-31 .4" />
    <path pathLength="1" strokeWidth="7" d="M41 62C33 70 25 77 16 84c10 5 20 10 28 18" />
    <path pathLength="1" strokeWidth="2.5" opacity=".45" d="M103 9c1 12 3 24 0 36M60 89c-13 2-25 2-37 1" />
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
  const { status, saved, save } = useSave("/api/next", { group, mode, unit, lang, tip: added, reset }, demo);
  if (!turn || !plan) return null;

  const first = turn.groups[0].group;
  const muscle = (m: string) => (t.muscles as Record<string, string>)[m] ?? m;
  const muscles = [...new Set(plan.exercises.flatMap((e) => worked[e.exercise_template_id]?.main ?? (e.change === "new" && tip ? tip.muscle : [])))].map(muscle);
  const errors: Record<string, string> = t.session.errors;

  /** De dónde sale lo que se propone, comparado con la última vez. */
  function before(e: NextExercise) {
    if (e.change === "new") return n.fresh;
    if (e.change === "repeat" || e.change === "more" || e.change === "weak") return n[e.change];
    const weight = e.weightBefore ? n.was(f.weight(e.weightBefore, unit)) : "";
    if (e.change) return `${weight}, ${e.change === "ready" ? n.ready : e.change === "rusty" ? n.rusty(t.trip.length(e.days)) : e.change === "reset" ? n.reset : n.tough}`;
    return e.sets.length < e.setsBefore ? n.fewer(e.setsBefore) : n.same;
  }

  return (
    <>
      <div>
        <div className="next-title"><h2>{n.title}</h2><Marker key={mode} /></div>
        {turn.groups.length > 1 && (
          <div className="turns" role="group" aria-label={n.choose}>
            {turn.groups.map(({ group: g, days }) => (
              <button key={g} data-kind={g} aria-pressed={g === group} onClick={() => setChosen(g)}>
                <strong>{t.kinds[g]}</strong>
                <span>{t.ago(days)}</span>
                <i className="plate" aria-hidden="true" />
                {g === first && <em>{n.turn}</em>}
              </button>
            ))}
          </div>
        )}
        {group === first && turn.groups.length > 1 && <p>{turn.after ? n.after(lang === "de" ? t.kinds[turn.after] : t.kinds[turn.after].toLowerCase()) : n.rested}</p>}
        <p><strong>{t.kinds[group]}</strong>{muscles.length > 0 && `: ${muscles.join(", ")}`}. {n.info(plan.exercises.length, plan.minutes)}</p>
        <p className="muted">{plan.alternates ? n.rotate(f.shortDay(new Date(plan.from))) : n.from(f.shortDay(new Date(plan.from)))}</p>
        {mode === "busy" && <p>{n.short}</p>}
      </div>
      <div>
        <div className="next-units"><UnitToggle unit={unit} onUnit={onUnit} /></div>
        <ul className="plan">
          {plan.exercises.map((e) => {
            const weight = e.change === "ready" ? "up" : DOWN.includes(e.change ?? "") ? "down" : undefined;
            return (
              <li key={e.exercise_template_id}>
                <span>{e.title}</span>
                <span className="muted">{before(e)}</span>
                <Dose sets={e.sets} unit={unit} weight={weight} reps={UP.includes(e.change ?? "") ? "up" : undefined} />
              </li>
            );
          })}
        </ul>
        {/* Un consejo como mucho: primero lo que está atascado y, si no hay nada, el músculo olvidado. */}
        {plan.stuck ? (
          <div className="tip" data-added={reset ? "" : undefined}>
            <p><strong>{plan.stuck.title}</strong>: {n.stuck(plan.stuck.weeks)}</p>
            <More label={n.stuckWhat}><p>{n.stuckHow(f.weight(plan.stuck.kg, unit), plan.stuck.reps)}</p></More>
            <button onClick={() => setResetIn(reset ? null : group)}>{reset ? n.undo : n.use}</button>
          </div>
        ) : tip && (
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
          {saved ? (demo ? t.demo.saved : t.session.savedAs(n.routineTitle(t.kinds[group]))) : status.kind === "error" ? (errors[status.error ?? ""] ?? t.session.failed) : n.note}
        </p>
      </div>
    </>
  );
}
