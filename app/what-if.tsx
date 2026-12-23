"use client";

import { useState } from "react";
import type { Unit } from "@/lib/comeback";
import type { HevyWorkout } from "@/lib/hevy";
import { MAX_DAYS, musclesPastRest, RISK_HIGH, RISK_START, stageAt, type Stage } from "@/lib/what-if";
import { Session } from "./session";

const STAGES: Record<Stage, { title: string; text: string }> = {
  rest: { title: "Just rest.", text: "This is normal for you. Nothing to worry about." },
  longer: {
    title: "Longer than usual, but no harm done.",
    text: "Studies see little change in strength or muscle in the first three weeks.",
  },
  slipping: {
    title: "Strength may start to slip.",
    text: "After about three weeks it tends to fade faster. One session a week can be enough to hold on to it.",
  },
  likely: {
    title: "You'd probably notice a difference.",
    text: "By eight weeks most people have lost some strength and size. How much varies a lot, and it tends to come back faster than it took to build.",
  },
};

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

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
};

export function WhatIf({ now, daysOff, limit, muscles, workouts, assisted, unit, onUnit, injured, onInjured, onDay }: Props) {
  const start = Math.min(daysOff, MAX_DAYS);
  const [day, setDay] = useState(Math.min(Math.max(limit, start), MAX_DAYS));

  function pick(next: number) {
    setDay(next);
    onDay(next);
  }

  const stage = stageAt(day, limit);
  const past = musclesPastRest(muscles, day - daysOff);
  const date = dateFormat.format(new Date(now + (day - daysOff) * 86_400_000));
  const marks = [
    { day: limit, label: "Past your rest" },
    { day: RISK_START, label: "3 weeks" },
    { day: RISK_HIGH, label: "8 weeks" },
  ].filter((m) => m.day >= start && m.day <= MAX_DAYS);

  return (
    <section className="what-if" aria-labelledby="what-if-title">
      <div className="card pad">
      <h2 id="what-if-title">{daysOff >= limit ? "Where you are now" : "If you stopped training today"}</h2>
      <label htmlFor="days-off">
        <strong>{day} {day === 1 ? "day" : "days"} off</strong> <span className="muted">{date}</span>
      </label>
      <input
        id="days-off"
        type="range"
        min={start}
        max={MAX_DAYS}
        value={day}
        style={{ "--fill": `${((day - start) / Math.max(1, MAX_DAYS - start)) * 100}%` } as React.CSSProperties}
        onChange={(e) => pick(Number(e.target.value))}
        aria-valuetext={`${day} days off, ${date}. ${STAGES[stage].title}`}
      />
      <div className="jumps">
        {marks.map((m) => (
          <button key={m.label} className="jump" aria-pressed={day === m.day} onClick={() => pick(m.day)}>
            {m.label}
          </button>
        ))}
      </div>

      <p className="stage">{STAGES[stage].title}</p>
      <p>{STAGES[stage].text}</p>
      {past.length > 0 && (
        <p>
          <span className="muted">Past their normal rest: </span>
          {past.length === muscles.length && past.length > 1 ? "every muscle you train" : past.join(", ")}
        </p>
      )}
      {day < limit && <p><span className="muted">Normal rest for you: </span>up to day {limit - 1}.</p>}

      <p className="muted small">
        Based on general research (<a href="https://pubmed.ncbi.nlm.nih.gov/23529287/">detraining</a>,{" "}
        <a href="https://pubmed.ncbi.nlm.nih.gov/33629972/">maintenance</a>), not a measurement of your body.
      </p>

      </div>

      {day >= limit && workouts.length > 0 && <Session day={day} workouts={workouts} assisted={assisted} unit={unit} onUnit={onUnit} hurt={injured} onHurt={onInjured} />}
    </section>
  );
}
