"use client";

import { useState } from "react";
import type { Unit } from "@/lib/comeback";
import type { HevyWorkout } from "@/lib/hevy";
import { MAX_DAYS, musclesPastRest, RISK_HIGH, RISK_START, stageAt } from "@/lib/what-if";
import { useLang } from "./lang";
import { Session } from "./session";

type Props = {
  now: number;
  daysOff: number;
  limit: number;
  muscles: { name: string; days: number; limit: number }[];
  workouts: HevyWorkout[];
  assisted: string[];
  unit: Unit;
  onUnit: (unit: Unit) => void;
  injured: boolean;
  onInjured: (injured: boolean) => void;
  onDay: (day: number) => void;
  demo?: boolean;
};

export function WhatIf({ now, daysOff, limit, muscles, workouts, assisted, unit, onUnit, injured, onInjured, onDay, demo }: Props) {
  const { t, f } = useLang();
  const w = t.whatIf;
  const start = Math.min(daysOff, MAX_DAYS);
  const [day, setDay] = useState(Math.min(Math.max(limit, start), MAX_DAYS));

  function pick(next: number) {
    setDay(next);
    onDay(next);
  }

  const stage = stageAt(day, limit);
  const past = musclesPastRest(muscles, day - daysOff);
  const date = f.shortDay(new Date(now + (day - daysOff) * 86_400_000));
  const marks = [
    { day: limit, label: w.marks[0] },
    { day: RISK_START, label: w.marks[1] },
    { day: RISK_HIGH, label: w.marks[2] },
  ].filter((m) => m.day >= start && m.day <= MAX_DAYS);

  return (
    <section className="what-if" aria-labelledby="what-if-title">
      <div className="card pad">
      <h2 id="what-if-title">{daysOff >= limit ? w.now : w.ifStopped}</h2>
      <label htmlFor="days-off">
        <strong>{w.off(day)}</strong> <span className="muted">{date}</span>
      </label>
      <input
        id="days-off"
        type="range"
        min={start}
        max={MAX_DAYS}
        value={day}
        style={{ "--fill": `${((day - start) / Math.max(1, MAX_DAYS - start)) * 100}%` } as React.CSSProperties}
        onChange={(e) => pick(Number(e.target.value))}
        aria-valuetext={`${w.off(day)}, ${date}. ${w.stages[stage].title}`}
      />
      <div className="jumps">
        {marks.map((m) => (
          <button key={m.label} className="jump" aria-pressed={day === m.day} onClick={() => pick(m.day)}>
            {m.label}
          </button>
        ))}
      </div>

      <p className="stage">{w.stages[stage].title}</p>
      <p>{w.stages[stage].text}</p>
      {past.length > 0 && (
        <p>
          <span className="muted">{w.past} </span>
          {past.length === muscles.length && past.length > 1 ? w.all : past.join(", ")}
        </p>
      )}
      {day < limit && <p><span className="muted">{w.normal} </span>{w.upTo(limit - 1)}</p>}

      <p className="muted small">
        {w.research[0]}<a href="https://pubmed.ncbi.nlm.nih.gov/23529287/">{w.research[1]}</a>{w.research[2]}
        <a href="https://pubmed.ncbi.nlm.nih.gov/33629972/">{w.research[3]}</a>{w.research[4]}
      </p>

      </div>

      {day >= limit && workouts.length > 0 && <Session day={day} workouts={workouts} assisted={assisted} unit={unit} onUnit={onUnit} hurt={injured} onHurt={onInjured} demo={demo} />}
    </section>
  );
}
