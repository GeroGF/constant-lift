"use client";

import { useMemo, useState, type ReactNode } from "react";
import { CUTS, planComeback, stepsBack, type Unit } from "@/lib/comeback";
import { learnGym } from "@/lib/gym";
import type { HevyWorkout } from "@/lib/hevy";
import { learnedCut, lessonFor, lessons } from "@/lib/lesson";
import { RECENT } from "@/lib/next";
import { Line } from "./dose";
import { useLang } from "./lang";
import { More } from "./more";
import { useSave } from "./save";
import { UnitToggle } from "./unit";

type Props = { day: number; workouts: HevyWorkout[]; history: HevyWorkout[]; assisted: string[]; unit: Unit; onUnit: (unit: Unit) => void; hurt: boolean; onHurt: (hurt: boolean) => void; demo?: boolean;
  /** En el corcho de Entreno, la vuelta de verdad: cómo estás, el gato y los pasos hasta el peso de antes. */
  lead?: { text: ReactNode; cat: ReactNode } };

export function Session({ day, workouts, history, assisted, unit, onUnit, hurt, onHurt, demo, lead }: Props) {
  const { t, f, lang } = useLang();
  const s = t.session;
  const errors: Record<string, string> = s.errors;
  const [workoutId, setWorkoutId] = useState(workouts[0].id);
  const [chosenCut, setCut] = useState<number | null>(null);

  const workout = workouts.find((w) => w.id === workoutId) ?? workouts[0];
  const past = useMemo(() => lessons(history, assisted), [history, assisted]);
  const suggested = learnedCut(past, day);
  const lesson = lessonFor(past, day);
  const cut = chosenCut ?? suggested;
  const plan = planComeback(workout, cut, unit, new Set(assisted), useMemo(() => learnGym(history.slice(0, RECENT), unit), [history, unit]));
  const { status, saved, save } = useSave("/api/comeback", { workoutId, cut, unit, lang }, demo);

  const mostly = plan.some((e) => e.weightBefore && !assisted.includes(e.exercise_template_id));
  const steps = lead && !hurt && mostly ? stepsBack(day, cut) : [];

  const adjust = (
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
                <option key={c} value={c}>{c ? s.less(c) : s.same}{c === suggested ? ` ${s.suggested}` : ""}</option>
              ))}
            </select>
          </label>
        </div>
      )}
      <p className="muted small">{s.explain}</p>
    </More>
  );
  const list = hurt ? (
    <p>{s.noSession}</p>
  ) : (
    <>
      <ul className="plan">
        {plan.map((e, i) => (
          <Line key={i} title={e.title} why={s.was(e.setsBefore, e.weightBefore ? f.weight(e.weightBefore, unit) : null)} sets={e.sets} unit={unit} />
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
  );

  if (lead) return (
    <div className="return">
      <div className="return-top"><div><h2>{s.title}</h2>{lead.text}</div>{lead.cat}</div>
      {steps.length > 1 && (
        <>
          <ol className="steps-back" style={{ "--n": steps.length } as React.CSSProperties}>
            {steps.map((share, i) => (
              <li key={i}>
                {i === 0 && <em>{t.next.turn}</em>}
                <span aria-hidden="true">{Array.from({ length: 2 + Math.round((3 * i) / (steps.length - 1)) }, (_, n) => <i key={n} />)}</span>
                <strong>{share}%</strong>
                {i === 0 ? s.steps[0] : i === steps.length - 1 ? s.steps[2] : s.steps[1]}
              </li>
            ))}
          </ol>
        </>
      )}
      {!hurt && <div className="next-units">{steps.length > 1 && <p className="muted small">{lesson ? s.lesson(lesson.days, Math.round(lesson.share * 100), lesson.back) : s.stepsWhy}</p>}<UnitToggle unit={unit} onUnit={onUnit} /></div>}
      {list}
      {adjust}
    </div>
  );
  return (
    <div className="card pad session">
      <div className="row">
        <h2>{s.title}</h2>
        <UnitToggle unit={unit} onUnit={onUnit} />
      </div>
      {adjust}
      {list}
    </div>
  );
}
