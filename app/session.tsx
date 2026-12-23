"use client";

import { useState } from "react";
import { CUTS, planComeback, showWeight, suggestedCut, type PlannedExercise, type Unit } from "@/lib/comeback";
import type { HevyWorkout } from "@/lib/hevy";

const ERRORS: Record<string, string> = {
  expired: "Your Hevy session ended. Reload the page and try again.",
  limit: "Your Hevy plan allows 4 routines and you already have them. Delete one in Hevy, then save again.",
  scope: "Constant Lift doesn't have permission to save routines. Disconnect and connect Hevy again.",
};

const amount = (e: PlannedExercise) => {
  const s = e.sets[0];
  if (s.reps) return `${e.sets.length} × ${s.reps}`;
  if (s.duration_seconds) return `${e.sets.length} × ${s.duration_seconds} s`;
  if (s.distance_meters) return `${e.sets.length} × ${s.distance_meters} m`;
  return `${e.sets.length} ${e.sets.length === 1 ? "set" : "sets"}`;
};

export function Session({ day, workouts, assisted }: { day: number; workouts: HevyWorkout[]; assisted: string[] }) {
  const [workoutId, setWorkoutId] = useState(workouts[0].id);
  const [chosenCut, setCut] = useState<number | null>(null);
  const [unit, setUnit] = useState<Unit>("kg");
  const [hurt, setHurt] = useState(false);
  const [status, setStatus] = useState<{ kind: "idle" | "saving" | "saved" | "error"; error?: string }>({ kind: "idle" });

  const workout = workouts.find((w) => w.id === workoutId) ?? workouts[0];
  const cut = chosenCut ?? suggestedCut(day);
  const plan = planComeback(workout, cut, unit, new Set(assisted));
  // Lo guardado deja de coincidir en cuanto se cambia algo.
  const key = `${workoutId}-${cut}-${unit}`;
  const [savedKey, setSavedKey] = useState("");
  const saved = status.kind === "saved" && savedKey === key;

  async function save() {
    setStatus({ kind: "saving" });
    try {
      const res = await fetch("/api/comeback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workoutId, cut, unit }),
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
    <div className="session">
      <h3>Your way back</h3>
      <label className="check">
        <input type="checkbox" checked={hurt} onChange={(e) => setHurt(e.target.checked)} />
        I'm coming back from an injury or something hurts
      </label>
      {hurt ? (
        <p>Then we won't guess a session for you. Check with a doctor or physio first, and come back when you're cleared to train.</p>
      ) : (
        <>
          <div className="options">
            <label>
              Session
              <select value={workoutId} onChange={(e) => setWorkoutId(e.target.value)}>
                {workouts.map((w, i) => (
                  <option key={w.id} value={w.id}>{w.title}{i === 0 ? " (your last)" : ""}</option>
                ))}
              </select>
            </label>
            <label>
              Weight
              <select value={cut} onChange={(e) => setCut(Number(e.target.value))}>
                {CUTS.map((c) => (
                  <option key={c} value={c}>{c ? `${c}% less` : "Same weight"}{c === suggestedCut(day) ? " (suggested)" : ""}</option>
                ))}
              </select>
            </label>
            <label>
              Units
              <select value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
                <option value="kg">kg</option>
                <option value="lb">lb</option>
              </select>
            </label>
          </div>
          <ul>
            {plan.map((e, i) => (
              <li key={i}>
                <span>{e.title}</span>
                <span className="muted">
                  was {e.setsBefore} {e.setsBefore === 1 ? "set" : "sets"}{e.weightBefore ? ` from ${showWeight(e.weightBefore, unit)}` : ""}
                </span>
                <span>{amount(e)}{e.sets[0].weight_kg ? `, ${showWeight(e.sets[0].weight_kg, unit)}` : ""}</span>
              </li>
            ))}
          </ul>
          <button className="button" onClick={save} disabled={status.kind === "saving" || saved}>
            {status.kind === "saving" ? "Saving…" : saved ? "Saved to Hevy" : "Save to Hevy"}
          </button>
          <p className="muted small" role="status">
            {saved
              ? `It's in your Hevy routines as "Easy return: ${workout.title}".`
              : status.kind === "error"
                ? (ERRORS[status.error ?? ""] ?? "Hevy didn't save it. Try again in a minute.")
                : "Adds one routine to your Hevy, or updates the one we made before. Your other routines stay as they are. The weights are a cautious starting point, so go by how you feel."}
          </p>
        </>
      )}
    </div>
  );
}
