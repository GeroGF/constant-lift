"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { Unit } from "@/lib/comeback";
import type { HevyWorkout } from "@/lib/hevy";
import { learnedCut, lessons } from "@/lib/lesson";
import { MAX_DAYS, musclesPastRest, RISK_HIGH, stageAt } from "@/lib/what-if";
import { useLang } from "./lang";
import { More } from "./more";
import { Session } from "./session";

const STOPS = [6, 12, 24];

type Props = {
  now: number;
  daysOff: number;
  limit: number;
  muscles: { name: string; days: number; limit: number }[];
  workouts: HevyWorkout[]; history: HevyWorkout[];
  assisted: string[];
  unit: Unit;
  onUnit: (unit: Unit) => void;
  injured: boolean;
  onInjured: (injured: boolean) => void;
  onDay: (day: number) => void;
  /** El gato, que reacciona al día que se está mirando. */
  cat: ReactNode;
  /** Sin la sesión fácil al lado, cuando ya está puesta en el corcho. */
  alone: boolean;
  demo?: boolean;
};

export function WhatIf({ now, daysOff, limit, muscles, workouts, history, assisted, unit, onUnit, injured, onInjured, onDay, cat, alone, demo }: Props) {
  const { t, f } = useLang();
  const w = t.whatIf;
  const start = Math.min(daysOff, MAX_DAYS);
  // La barra llega a 24 días. Quien ya lleva más tiempo fuera la ve en semanas.
  const end = start < STOPS.at(-1)! ? STOPS.at(-1)! : MAX_DAYS;
  const [day, setDay] = useState(Math.min(Math.max(limit, start), end));

  const past = useMemo(() => lessons(history, assisted), [history, assisted]);

  function pick(next: number) {
    setDay(next);
    onDay(next);
  }

  const stage = stageAt(day, limit);
  const rested = musclesPastRest(muscles, day - daysOff);
  const date = f.shortDay(new Date(now + (day - daysOff) * 86_400_000));
  // Las mismas paradas que la demo. La primera es dónde estás; la que quedaría pegada a ella no sale.
  const span = end - start;
  const marks = [
    { day: start, label: start < limit ? t.demo.inRhythm : t.trip.length(start) },
    ...(end === STOPS.at(-1)
      ? STOPS.map((d) => ({ day: d as number, label: t.trip.length(d) }))
      : [{ day: RISK_HIGH, label: w.marks[0] }, { day: MAX_DAYS, label: w.marks[1] }]
    ).filter((m) => (m.day - start) / span > 0.2),
  ];

  return (
    <section className="what-if" aria-labelledby="what-if-title">
      <div className="sim">
      <div className="what-if-top">
        <div>
          <h2 id="what-if-title">{daysOff >= limit ? w.now : w.ifStopped}</h2>
          <label htmlFor="days-off">
            {/* El texto más largo reserva su sitio, para que la barra no baje al arrastrar. */}
            <strong><span>{w.off(day)}</span><span aria-hidden="true">{w.off(end)}</span></strong> <span className="muted">{date}</span>
          </label>
        </div>
        {cat}
      </div>
      <div className="bell-slider" style={{ "--at": (day - start) / Math.max(1, span) } as React.CSSProperties}>
        <input
          id="days-off"
          type="range"
          min={start}
          max={end}
          value={day}
          onChange={(e) => pick(Number(e.target.value))}
          aria-valuetext={`${w.off(day)}, ${date}. ${w.stages[stage].title}`}
        />
        <Kettlebell day={day} cut={day < limit ? 0 : learnedCut(past, day)} />
      </div>
      <div className="stops">
        {marks.map((m) => (
          <button key={m.day} style={{ "--at": (m.day - start) / Math.max(1, span) } as React.CSSProperties} aria-pressed={day === m.day} onClick={() => pick(m.day)}>
            {m.label}
          </button>
        ))}
      </div>

      <p className="stage">{w.stages[stage].title}</p>
      <p>{w.stages[stage].text}</p>
      {rested.length > 0 && (
        <p>
          <span className="muted">{w.past} </span>
          {rested.length === muscles.length && rested.length > 1 ? w.all : rested.join(", ")}
        </p>
      )}
      {day < limit && <p><span className="muted">{w.normal} </span>{w.upTo(limit - 1)}</p>}

      <More label={t.more.source}>
        <p className="muted small">
          {w.research[0]}<a href="https://pubmed.ncbi.nlm.nih.gov/23529287/">{w.research[1]}</a>{w.research[2]}
          <a href="https://pubmed.ncbi.nlm.nih.gov/33629972/">{w.research[3]}</a>{w.research[4]}
        </p>
      </More>

      </div>

      {/* La columna está siempre: si apareciera a medias, la barra cambiaría de ancho mientras se arrastra. */}
      {alone ? null : day < limit ? (
        <div className="card pad not-yet">
          <h2>{t.session.title}</h2>
          <p>{t.session.notYet}</p>
        </div>
      ) : workouts.length > 0 && <Session day={day} workouts={workouts} history={history} assisted={assisted} unit={unit} onUnit={onUnit} hurt={injured} onHurt={onInjured} demo={demo} />}
    </section>
  );
}

/** El tirador: una pesa rusa que encoge y cambia de color con los días. El número es el peso con el que la app propone volver. */
function Kettlebell({ day, cut }: { day: number; cut: number }) {
  // Hay cuatro dibujos; los porcentajes de en medio usan el siguiente.
  const shown = [0, 5, 15, 20].find((c) => c >= cut) ?? 20;
  return (
    <div className="bell" style={{ scale: day <= 24 ? 1 - (0.34 * day) / 24 : 0.66 - (0.1 * (day - 24)) / 60 }} aria-hidden="true">
      {/* Todas cargadas a la vez, para que el cambio de color sea instantáneo. */}
      {[0, 5, 15, 20].map((c) => <img key={c} src={`/bell-${c}.webp`} alt="" width="208" height="260" data-shown={c === shown ? "" : undefined} />)}
      <strong key={cut}>{100 - cut}%</strong>
    </div>
  );
}
