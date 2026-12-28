"use client";

import { useState } from "react";
import { addDays, dayKey } from "@/lib/calendar";
import { endPhase, isActive, startPhase, type Phase, type PhaseKind } from "@/lib/phase";
import { useLang } from "./lang";
import { DaysPicker } from "./start";

type Choice = PhaseKind | "keep";
const CHOICES: Choice[] = ["build", "keep", "busy"];

type Props = {
  now: number;
  phase: Phase | null;
  onPhase: (phase: Phase | null) => void;
  learned: { usual: number; limit: number };
  /** Los días que eligió quien empieza; nada si ya se conoce su ritmo. */
  start: number | null;
  onStart: (days: number) => void;
  open: boolean;
  onOpen: (open: boolean) => void;
};

/** Qué quiere la persona ahora. Vale en cuanto se toca, y la sesión de debajo cambia con ello. */
export function Goal({ now, phase, onPhase, learned, start, onStart, open, onOpen }: Props) {
  const { t, f } = useLang();
  const ph = t.phase;
  const today = dayKey(new Date(now));
  const current = isActive(phase, today) ? phase : null;
  const choice: Choice = current?.kind ?? "keep";
  // Si se cambia una fase en marcha, "antes" sigue siendo lo de antes de empezarla.
  const before = current?.before ?? learned;
  // Los días elegidos se recuerdan al ir probando de una opción a otra.
  const [days, setDays] = useState<Record<PhaseKind, number>>({
    build: current?.kind === "build" ? current.days : before.usual,
    busy: current?.kind === "busy" ? current.days : Math.max(0, Math.floor(before.usual / 2)),
  });
  const [until, setUntil] = useState(current?.until ?? dayKey(addDays(new Date(now), 21)));

  function choose(kind: Choice, picked = kind === "keep" ? 0 : days[kind], date = until) {
    if (kind === "keep") {
      if (current) onPhase(endPhase(current, today));
      return;
    }
    setDays({ ...days, [kind]: picked });
    setUntil(date);
    onPhase(startPhase(phase, today, { kind, days: picked, until: kind === "busy" ? date : null, before }));
  }

  const options =
    choice === "build"
      ? [before.usual, before.usual + 1, before.usual + 2].filter((d) => d <= 7)
      : Array.from({ length: before.usual }, (_, i) => i);
  const explain =
    choice === "keep" ? (start ? ph.explainStart : ph.explainKeep(before.usual))
    : choice === "busy" ? ph.explainBusy(f.shortDay(new Date(`${current!.until}T12:00`)))
    : current!.days > before.usual ? ph.explainBuild : null;

  // Se elige pocas veces: plegado, dice qué hay elegido y deja sitio a la sesión.
  if (!open) {
    return (
      <div className="goal-now">
        <p>{ph.now}<strong>{ph[choice].title}</strong></p>
        <button aria-expanded="false" onClick={() => onOpen(true)}>{ph.change}</button>
      </div>
    );
  }
  return (
    <div className="goal">
      <div className="goal-top"><h2 id="goal-title">{ph.question}</h2><button aria-expanded="true" onClick={() => onOpen(false)}>{ph.ready}</button></div>
      <div className="choices" role="group" aria-labelledby="goal-title">
        {CHOICES.map((c) => (
          <button key={c} aria-pressed={choice === c} onClick={() => choice !== c && choose(c)}>
            <strong>{ph[c].title}</strong>
            <span>{ph[c].text}</span>
          </button>
        ))}
      </div>
      {/* En el móvil no cabe dentro de cada botón: sale solo la de la opción elegida. */}
      <p className="chosen" aria-hidden="true">{ph[choice].text}</p>
      {choice === "keep" && start && (
        <div className="setup">
          <span>{ph.days}</span>
          <DaysPicker days={start} onDays={onStart} />
        </div>
      )}
      {choice !== "keep" && (
        <div className="setup">
          <span id="days-label">{ph.days}</span>
          <div className="numbers" role="group" aria-labelledby="days-label">
            {options.map((d) => (
              <button key={d} aria-pressed={current!.days === d} onClick={() => choose(choice, d)}>{d === 0 ? ph.none : d}</button>
            ))}
          </div>
          {choice === "busy" && (
            <label>
              {ph.until}
              <input type="date" min={dayKey(addDays(new Date(now), 1))} value={current!.until ?? until} onChange={(e) => e.target.value > today && choose("busy", current!.days, e.target.value)} />
            </label>
          )}
        </div>
      )}
      {explain && <p className="muted small">{explain}</p>}
    </div>
  );
}
