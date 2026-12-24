"use client";

import { useState } from "react";
import { addDays, dayKey } from "@/lib/calendar";
import type { Unit } from "@/lib/comeback";
import type { HevyWorkout } from "@/lib/hevy";
import { endPhase, isActive, readyToGoUp, type Phase, type PhaseKind } from "@/lib/phase";
import { useLang } from "./lang";
import { UnitToggle } from "./unit";

type Choice = PhaseKind | "keep";
const CHOICES: { id: Choice; kind: string }[] = [
  { id: "build", kind: "push" },
  { id: "keep", kind: "legs" },
  { id: "busy", kind: "pull" },
];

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
  const { t, f } = useLang();
  const ph = t.phase;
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
        <h2>{ph.question}</h2>
        <div className="choices" role="group" aria-label={ph.label}>
          {CHOICES.map((c) => (
            <button key={c.id} data-kind={c.kind} aria-pressed={choice === c.id} onClick={() => setChoice(c.id)}>
              <strong>{ph[c.id].title}</strong>
              <span>{ph[c.id].text}</span>
            </button>
          ))}
        </div>

        {choice !== "keep" && options.length === 0 && <p>{ph.full}</p>}
        {choice !== "keep" && options.length > 0 && (
          <div className="setup">
            <div>
              <p id="days-label">{ph.days} <span className="muted">{ph.usually(before.usual)}</span></p>
              <div className="numbers" role="group" aria-labelledby="days-label">
                {options.map((d) => (
                  <button key={d} aria-pressed={picked === d} onClick={() => setDays({ ...days, [choice]: d })}>{d === 0 ? ph.none : d}</button>
                ))}
              </div>
            </div>
            {choice === "busy" && (
              <label>
                {ph.until}
                <input type="date" min={dayKey(addDays(new Date(now), 1))} value={until} onChange={(e) => e.target.value > today && setUntil(e.target.value)} />
              </label>
            )}
          </div>
        )}

        <p className="muted explain">
          {choice === "build"
            ? ph.explainBuild
            : choice === "busy"
              ? ph.explainBusy(f.shortDay(new Date(`${until}T12:00`)))
              : ph.explainKeep(before.usual)}
        </p>
        {(choice === "keep" || options.length > 0) && (
          <button className="button" onClick={save} disabled={unchanged}>
            {unchanged ? ph.current : choice === "keep" ? ph.back : current?.kind === choice ? ph.update : ph.start}
          </button>
        )}
      </section>

      {current?.kind === "build" && (
        <section className="card pad">
          <div className="row">
            <h2>{ph.ready}</h2>
            <UnitToggle unit={unit} onUnit={onUnit} />
          </div>
          {steps.length === 0 ? (
            <p className="muted">{ph.nothing}</p>
          ) : (
            <>
              <ul className="steps">
                {steps.map((s) => (
                  <li key={s.title}><span>{s.title}</span><span><span className="muted">{f.number(s.now)} {unit} {ph.to} </span><strong>{f.number(s.next)} {unit}</strong></span></li>
                ))}
              </ul>
              <p className="muted small">{ph.held}</p>
            </>
          )}
        </section>
      )}
    </div>
  );
}
