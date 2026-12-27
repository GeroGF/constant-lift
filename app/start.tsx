"use client";

import { STARTS } from "@/lib/phase";
import { useLang } from "./lang";

type Days = { days: number | null; onDays: (days: number) => void };

/** Los días por semana, de uno a seis. */
export function DaysPicker({ days, onDays }: Days) {
  const { t } = useLang();
  return (
    <div className="numbers six" role="group" aria-label={t.phase.days}>
      {STARTS.map((d) => <button key={d} aria-pressed={d === days} onClick={() => onDays(d)}>{d}</button>)}
    </div>
  );
}

/** A quien empieza no se le puede leer el ritmo todavía, así que se le pregunta. */
export function AskDays({ onDays }: { onDays: (days: number) => void }) {
  const { t } = useLang();
  return (
    <section className="card pad ask">
      <h2>{t.start.title}</h2>
      <p>{t.start.text}</p>
      <DaysPicker days={null} onDays={onDays} />
    </section>
  );
}

export const LEARNING_WEEKS = 4;

/** Cuánto falta para conocer su ritmo de verdad. */
export function Learning({ week }: { week: number }) {
  const { t } = useLang();
  return (
    <div className="learning">
      <span aria-hidden="true">{Array.from({ length: LEARNING_WEEKS }, (_, i) => <i key={i} data-on={i < week ? "" : undefined} />)}</span>
      <p>{t.start.week(week, LEARNING_WEEKS)}</p>
    </div>
  );
}
