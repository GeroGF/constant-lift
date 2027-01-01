"use client";

import type { ReactNode } from "react";
import type { PlannedSet, Unit } from "@/lib/comeback";
import { useLang } from "./lang";

type Way = "up" | "down";
type DoseProps = { sets: PlannedSet[]; unit: Unit; weight?: Way; reps?: Way };
const Arrow = ({ way }: { way: Way }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={way === "up" ? "M8 14V2M3 7l5-5 5 5" : "M8 2v12M3 9l5 5 5-5"} /></svg>
);

/** Lo principal de un ejercicio: el peso más alto y cuánto se hace con él. */
function summary(sets: PlannedSet[]) {
  const top = sets.reduce((a, b) => ((b.weight_kg ?? 0) > (a.weight_kg ?? 0) ? b : a));
  // Si las series con ese peso no son iguales, de la más floja a la mejor: 8-10.
  const counts = sets.filter((s) => s.weight_kg === top.weight_kg && s.reps).map((s) => s.reps!);
  const [low, high] = [Math.min(...counts), Math.max(...counts)];
  return { top, high, range: counts.length ? `${low === high ? low : `${low}-${high}`}` : null };
}

/** En corto: 3 × 30 s, 3 × 8-10. */
export function amount(sets: PlannedSet[]) {
  const { top, range } = summary(sets);
  const each = range ?? (top.duration_seconds ? `${top.duration_seconds}\u00a0s` : top.distance_meters ? `${top.distance_meters}\u00a0m` : null);
  return each ? `${sets.length}\u00a0×\u00a0${each}` : `${sets.length}`;
}

/** Un ejercicio en una línea. Al tocarlo se abre con el porqué y cada número con su nombre. */
export function Line({ title, why, free, children, ...dose }: { title: string; why: string; /** Sin peso conocido: lo elige la persona. */ free?: string; /** Lo que se puede hacer con él. */ children?: ReactNode } & DoseProps) {
  const { t, f } = useLang();
  const { sets, unit, weight, reps } = dose;
  const { top, range } = summary(sets);
  const amount = range ?? (top.duration_seconds ? `${top.duration_seconds} s` : top.distance_meters ? `${top.distance_meters} m` : null);
  const said = (way?: Way) => way && <><Arrow way={way} /><span className="sr-only">{t.next[way]}</span></>;
  return (
    <li>
      <details>
        <summary>
          <span>{title}</span>
          <b>
            <span data-way={reps}>{sets.length}{amount && ` × ${amount}`}{said(reps)}</span>
            {top.weight_kg ? <span data-way={weight}>{f.weight(top.weight_kg, unit)}{said(weight)}</span> : free ? <span>{free}</span> : null}
          </b>
        </summary>
        <p className="muted">{why}</p>
        <Dose {...dose} />
        {children && <p className="acts">{children}</p>}
      </details>
    </li>
  );
}

/** Cuántas series, de cuánto y con qué peso, cada número con su nombre. Las flechas dicen qué sube o baja. */
export function Dose({ sets, unit, weight, reps }: DoseProps) {
  const { t, f } = useLang();
  const d = t.dose;
  const { top, high, range } = summary(sets);
  const amount = range ? [range, d.reps(high)] : top.duration_seconds ? [top.duration_seconds, d.seconds] : top.distance_meters ? [top.distance_meters, d.meters] : null;
  const said = (way?: Way) => way && <span className="sr-only">, {t.next[way]}</span>;
  return (
    <div className="dose">
      <p><b>{sets.length}</b> {d.sets(sets.length)}</p>
      {amount && <p data-way={reps}><b>{reps && <Arrow way={reps} />}{amount[0]}</b> {amount[1]}{said(reps)}</p>}
      {top.weight_kg ? <p data-way={weight}><b>{weight && <Arrow way={weight} />}{f.weight(top.weight_kg, unit)}</b> {d.weight}{said(weight)}</p> : null}
    </div>
  );
}
