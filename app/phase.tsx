"use client";

import { useState } from "react";
import { addDays, dayKey } from "@/lib/calendar";
import type { Unit } from "@/lib/comeback";
import type { HevyWorkout } from "@/lib/hevy";
import { endPhase, isActive, readyToGoUp, type Phase, type PhaseKind } from "@/lib/phase";
import { UnitToggle } from "./unit";

type Choice = PhaseKind | "keep";
const CHOICES: { id: Choice; title: string; text: string; kind: string }[] = [
  { id: "build", title: "I want to lift more", text: "More days, and a nudge when a lift is ready to go up.", kind: "push" },
  { id: "keep", title: "Keep my rhythm", text: "I follow what you usually do.", kind: "legs" },
  { id: "busy", title: "I'm busy for a while", text: "Exams, work, life. Fewer days and no guilt.", kind: "pull" },
];
const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" });

type Props = {
  now: number;
  phase: Phase | null;
  onPhase: (phase: Phase | null) => void;
  learned: { usual: number; limit: number };
  workouts: HevyWorkout[];
  assisted: string[];
  unit: Unit;
  onUnit: (unit: Unit) => void;
};

export function PhasePicker({ now, phase, onPhase, learned, workouts, assisted, unit, onUnit }: Props) {
  const today = dayKey(new Date(now));
  const current = isActive(phase, today) ? phase : null;
  // Si se cambia una fase en marcha, "antes" sigue siendo lo de antes de empezarla.
  const before = current?.before ?? learned;
  const [choice, setChoice] = useState<Choice>(current?.kind ?? "keep");
  const [days, setDays] = useState<Record<PhaseKind, number>>({
    build: current?.kind === "build" ? current.days : Math.min(7, before.usual + 1),
    busy: current?.kind === "busy" ? current.days : Math.max(0, Math.floor(before.usual / 2)),
  });
  const [until, setUntil] = useState(current?.until ?? dayKey(addDays(new Date(now), 21)));

  const options =
    choice === "build"
      ? [before.usual + 1, before.usual + 2].filter((d) => d <= 7)
      : Array.from({ length: before.usual }, (_, i) => i);
  const picked = choice === "keep" ? 0 : days[choice];
  const unchanged =
    choice === "keep" ? !current : current?.kind === choice && current.days === picked && (choice === "build" || current.until === until);
  const steps = current?.kind === "build" ? readyToGoUp(workouts, assisted, unit, now) : [];

  function save() {
    if (choice === "keep") {
      if (current) onPhase(endPhase(current, today));
      return;
    }
    onPhase({ kind: choice, days: picked, from: current?.kind === choice ? current.from : today, until: choice === "busy" ? until : null, before });
  }

  return (
    <div className="phase">
      <section className="card pad">
        <h2>What are you in for right now?</h2>
        <div className="choices" role="group" aria-label="Training phase">
          {CHOICES.map((c) => (
            <button key={c.id} data-kind={c.kind} aria-pressed={choice === c.id} onClick={() => setChoice(c.id)}>
              <strong>{c.title}</strong>
              <span>{c.text}</span>
            </button>
          ))}
        </div>

        {choice !== "keep" && options.length === 0 && <p>You already train every day. There's nothing to add, so rest well.</p>}
        {choice !== "keep" && options.length > 0 && (
          <div className="setup">
            <div>
              <p id="days-label">Days a week <span className="muted">(you usually do {before.usual})</span></p>
              <div className="numbers" role="group" aria-labelledby="days-label">
                {options.map((d) => (
                  <button key={d} aria-pressed={picked === d} onClick={() => setDays({ ...days, [choice]: d })}>{d === 0 ? "None" : d}</button>
                ))}
              </div>
            </div>
            {choice === "busy" && (
              <label>
                Back to normal on
                <input type="date" min={dayKey(addDays(new Date(now), 1))} value={until} onChange={(e) => e.target.value > today && setUntil(e.target.value)} />
              </label>
            )}
          </div>
        )}

        <p className="muted explain">
          {choice === "build"
            ? "Your bar asks for the new number from next Monday, and I'll check on you a little sooner."
            : choice === "busy"
              ? `Your bar asks for less and I wait longer before worrying. On ${dateFormat.format(new Date(`${until}T12:00`))} everything goes back to how you trained before.`
              : `That's about ${before.usual} a week, learned from your workouts.`}
        </p>
        {(choice === "keep" || options.length > 0) && (
          <button className="button" onClick={save} disabled={unchanged}>
            {unchanged ? "This is your phase now" : choice === "keep" ? "Go back to my rhythm" : current?.kind === choice ? "Update" : "Start this phase"}
          </button>
        )}
      </section>

      {current?.kind === "build" && (
        <section className="card pad">
          <div className="row">
            <h2>Ready to go up</h2>
            <UnitToggle unit={unit} onUnit={onUnit} />
          </div>
          {steps.length === 0 ? (
            <p className="muted">Nothing yet. A lift shows up here once you repeat the same weight twice without losing reps.</p>
          ) : (
            <>
              <ul className="steps">
                {steps.map((s) => (
                  <li key={s.title}><span>{s.title}</span><span><span className="muted">{s.now} to </span><strong>{s.next}</strong></span></li>
                ))}
              </ul>
              <p className="muted small">You held these weights for two sessions without losing reps. Go up only if they felt under control.</p>
            </>
          )}
        </section>
      )}
    </div>
  );
}
