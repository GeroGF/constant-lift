"use client";

import { useState } from "react";
import { CUTS, planComeback, suggestedCut, type PlannedExercise, type Unit } from "@/lib/comeback";
import type { HevyWorkout } from "@/lib/hevy";
import type { Messages } from "@/lib/i18n";
import { useLang } from "./lang";
import { More } from "./more";
import { useSave } from "./save";
import { UnitToggle } from "./unit";

/** Series por repeticiones, según la serie que se pida (la primera, si no se dice). */
export const amount = (e: PlannedExercise, t: Messages, s = e.sets[0]) => {
  if (s.reps) return `${e.sets.length} × ${s.reps}`;
  if (s.duration_seconds) return `${e.sets.length} × ${s.duration_seconds} s`;
  if (s.distance_meters) return `${e.sets.length} × ${s.distance_meters} m`;
  return t.session.sets(e.sets.length);
};

type Props = { day: number; workouts: HevyWorkout[]; assisted: string[]; unit: Unit; onUnit: (unit: Unit) => void; hurt: boolean; onHurt: (hurt: boolean) => void; demo?: boolean };

export function Session({ day, workouts, assisted, unit, onUnit, hurt, onHurt, demo }: Props) {
  const { t, f, lang } = useLang();
  const s = t.session;
  const errors: Record<string, string> = s.errors;
  const [workoutId, setWorkoutId] = useState(workouts[0].id);
  const [chosenCut, setCut] = useState<number | null>(null);

  const workout = workouts.find((w) => w.id === workoutId) ?? workouts[0];
  const cut = chosenCut ?? suggestedCut(day);
  const plan = planComeback(workout, cut, unit, new Set(assisted));
  const { status, saved, save } = useSave("/api/comeback", { workoutId, cut, unit, lang }, demo);

  return (
    <div className="card pad session">
      <div className="row">
        <h2>{s.title}</h2>
        <UnitToggle unit={unit} onUnit={onUnit} />
      </div>
      <More label={t.more.adjust} open={hurt || undefined}>
        <label className="check">
          <input type="checkbox" checked={hurt} onChange={(e) => onHurt(e.target.checked)} />
          {s.hurt}
        </label>
        {!hurt && (
          <div className="options">
            <label>
              {s.session}
              <select value={workoutId} onChange={(e) => setWorkoutId(e.target.value)}>
                {workouts.map((w, i) => (
                  <option key={w.id} value={w.id}>{w.title}{i === 0 ? ` ${s.yourLast}` : ""}</option>
                ))}
              </select>
            </label>
            <label>
              {s.weight}
              <select value={cut} onChange={(e) => setCut(Number(e.target.value))}>
                {CUTS.map((c) => (
                  <option key={c} value={c}>{c ? s.less(c) : s.same}{c === suggestedCut(day) ? ` ${s.suggested}` : ""}</option>
                ))}
              </select>
            </label>
          </div>
        )}
        <p className="muted small">{s.explain}</p>
      </More>
      {hurt ? (
        <p>{s.noSession}</p>
      ) : (
        <>
          <ul className="plan">
            {plan.map((e, i) => (
              <li key={i}>
                <span>{e.title}</span>
                <span className="muted">
                  {s.was(e.setsBefore, e.weightBefore ? f.weight(e.weightBefore, unit) : null)}
                </span>
                <span>{amount(e, t)}{e.sets[0].weight_kg ? `, ${f.weight(e.sets[0].weight_kg, unit)}` : ""}</span>
              </li>
            ))}
          </ul>
          <button className="button" onClick={save} disabled={status.kind === "saving" || saved}>
            {status.kind === "saving" ? s.saving : saved && !demo ? s.saved : s.save}
          </button>
          <p className="muted small" role="status">
            {saved
              ? demo ? t.demo.saved : s.savedAs(s.routineTitle(workout.title))
              : status.kind === "error"
                ? (errors[status.error ?? ""] ?? s.failed)
                : null}
          </p>
        </>
      )}
    </div>
  );
}
