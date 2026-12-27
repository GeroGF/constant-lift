"use client";

import { useMemo, useState } from "react";
import type { Unit } from "@/lib/comeback";
import type { HevyWorkout } from "@/lib/hevy";
import type { Kind, Worked } from "@/lib/muscles";
import { planNext, tipFor, whoseTurn, type Group, type Mode, type NextExercise } from "@/lib/next";
import { useLang } from "./lang";
import { useSave } from "./save";
import { amount } from "./session";
import { UnitToggle } from "./unit";

type Props = {
  now: number; workouts: HevyWorkout[]; kinds: Record<string, Kind>; worked: Record<string, Worked>; assisted: string[];
  mode: Mode; unit: Unit; onUnit: (unit: Unit) => void; demo?: boolean;
};

const top = (e: NextExercise) => e.sets.reduce((a, b) => ((b.weight_kg ?? 0) > (a.weight_kg ?? 0) ? b : a));

/** Qué entrenar la próxima vez, según lo que toca y la fase. Se puede cambiar de grupo y guardar en Hevy. */
export function Next({ now, workouts, kinds, worked, assisted, mode, unit, onUnit, demo }: Props) {
  const { t, f, lang } = useLang();
  const n = t.next;
  const turn = useMemo(() => whoseTurn(workouts, kinds, now), [workouts, kinds, now]);
  const [chosen, setChosen] = useState<Group | null>(null);
  const group = chosen ?? turn?.groups[0].group ?? "full";
  const tip = useMemo(() => tipFor({ workouts, kinds, assisted, worked }, group, mode, unit, now), [workouts, kinds, assisted, worked, group, mode, unit, now]);
  // Añadido solo a la sesión de ese grupo: al mirar otra, se empieza de nuevo.
  const [addedTo, setAddedTo] = useState<Group | null>(null);
  const added = tip !== null && addedTo === group;
  const plan = useMemo(() => planNext({ workouts, kinds, assisted }, group, mode, unit, now, added ? tip : null), [workouts, kinds, assisted, group, mode, unit, now, added, tip]);
  const { status, saved, save } = useSave("/api/next", { group, mode, unit, lang, tip: added }, demo);
  if (!turn || !plan) return null;

  const first = turn.groups[0].group;
  const muscle = (m: string) => (t.muscles as Record<string, string>)[m] ?? m;
  const muscles = [...new Set(plan.exercises.flatMap((e) => worked[e.exercise_template_id]?.main ?? []))].map(muscle);
  const errors: Record<string, string> = t.session.errors;

  const dose = (e: NextExercise) => {
    const best = top(e);
    return `${amount(e, t, best)}${best.weight_kg ? `, ${f.weight(best.weight_kg, unit)}` : ""}`;
  };

  /** De dónde sale lo que se propone, comparado con la última vez. */
  function before(e: NextExercise) {
    if (e.change === "repeat") return n.repeat;
    const weight = e.weightBefore ? n.was(f.weight(e.weightBefore, unit)) : "";
    if (e.change) return `${weight}, ${e.change === "ready" ? n.ready : e.change === "rusty" ? n.rusty(t.trip.length(e.days)) : n.tough}`;
    return e.sets.length < e.setsBefore ? n.fewer(e.setsBefore) : n.same;
  }

  return (
    <>
      <div>
        <h2>{n.title}</h2>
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
            const way = e.change && e.change !== "repeat" && (e.change === "ready" ? "up" : "down");
            return (
              <li key={e.exercise_template_id}>
                <span>{e.title}</span>
                <span className="muted">{before(e)}</span>
                <span data-way={way || undefined}>
                  {way && <><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={way === "up" ? "M8 14V2M3 7l5-5 5 5" : "M8 2v12M3 9l5 5 5-5"} /></svg><span className="sr-only">{n[way]} </span></>}
                  {dose(e)}
                </span>
              </li>
            );
          })}
        </ul>
        {tip && (
          <div className="tip" data-added={added ? "" : undefined}>
            <p><strong>{n.tip}</strong> {tip.exercise.title}{!added && `, ${dose(tip.exercise)}`}</p>
            <p className="small">{n.tipWhy(`${muscle(tip.muscle)} ${tip.sets}`, `${muscle(tip.top)} ${tip.topSets}`)}</p>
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
