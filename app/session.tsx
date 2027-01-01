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

/** La marca verde de «ya está hecho». */
export const Done = () => (
  <svg className="done" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="11" /><path d="M6.5 12.5l3.8 3.8 7.2-8" /></svg>
);

export type InHevy = { workout: string; cut: number; unit: Unit; title: string };
type Props = { day: number; workouts: HevyWorkout[]; history: HevyWorkout[]; assisted: string[]; unit: Unit; onUnit: (unit: Unit) => void; hurt: boolean; onHurt: (hurt: boolean) => void; demo?: boolean;
  /** Lo que ya está guardado en Hevy. Si aquí se cambia algo, se puede guardar otra vez. */
  inHevy?: InHevy;
  /** En el corcho de Entreno, la vuelta de verdad: cómo estás, el gato y los pasos hasta el peso de antes. */
  lead?: { text: ReactNode; cat: ReactNode } };

export function Session({ day, workouts, history, assisted, unit, onUnit, hurt, onHurt, demo, inHevy, lead }: Props) {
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
  const plan = planComeback(workout, cut, unit, new Set(assisted), useMemo(() => learnGym(history.slice(0, RECENT), unit), [history, unit]), history.slice(0, RECENT));
  const { status, saved, save } = useSave("/api/comeback", { workoutId, cut, unit, lang }, demo);
  // Lo último que se guarda aquí manda sobre lo que había al abrir la página.
  const before = status.kind === "idle" && inHevy?.workout === workoutId && inHevy.cut === cut && inHevy.unit === unit ? inHevy.title : null;
  const there = demo ? null : saved ? s.routineTitle(workout.title) : before;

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
      {!there && (
        <button className="button" onClick={save} disabled={status.kind === "saving" || saved}>
          {status.kind === "saving" ? s.saving : s.save}
        </button>
      )}
      <p className={there ? "in-hevy" : "muted small"} role="status">
        {there
          ? <><Done /><span><b>{s.saved}</b>{s.savedAs(there)}</span></>
          : saved ? t.demo.saved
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
