"use client";

import { useState } from "react";
import { CUTS, planComeback, suggestedCut, type PlannedExercise, type Unit } from "@/lib/comeback";
import type { HevyWorkout } from "@/lib/hevy";
import type { Messages } from "@/lib/i18n";
import { useLang } from "./lang";
import { More } from "./more";
import { UnitToggle } from "./unit";

const amount = (e: PlannedExercise, t: Messages) => {
  const s = e.sets[0];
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
  const [status, setStatus] = useState<{ kind: "idle" | "saving" | "saved" | "error"; error?: string }>({ kind: "idle" });

  const workout = workouts.find((w) => w.id === workoutId) ?? workouts[0];
  const cut = chosenCut ?? suggestedCut(day);
  const plan = planComeback(workout, cut, unit, new Set(assisted));
  // Lo guardado deja de coincidir en cuanto se cambia algo.
  const key = `${workoutId}-${cut}-${unit}-${lang}`;
  const [savedKey, setSavedKey] = useState("");
  const saved = status.kind === "saved" && savedKey === key;

  async function save() {
    if (demo) {
      setSavedKey(key);
      setStatus({ kind: "saved" });
      return;
    }
    setStatus({ kind: "saving" });
    try {
      const res = await fetch("/api/comeback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workoutId, cut, unit, lang }),
      });
      if (res.ok) {
        setSavedKey(key);
        setStatus({ kind: "saved" });
      } else {
        setStatus({ kind: "error", error: (await res.json().catch(() => ({}))).error });
      }
    } catch {
      setStatus({ kind: "error" });
    }
  }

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
