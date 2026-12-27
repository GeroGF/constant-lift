"use client";

import type { PlannedSet, Unit } from "@/lib/comeback";
import { useLang } from "./lang";

type Way = "up" | "down";
const Arrow = ({ way }: { way: Way }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={way === "up" ? "M8 14V2M3 7l5-5 5 5" : "M8 2v12M3 9l5 5 5-5"} /></svg>
);

/** Cuántas series, de cuánto y con qué peso, cada número con su nombre. Las flechas dicen qué sube o baja. */
export function Dose({ sets, unit, weight, reps }: { sets: PlannedSet[]; unit: Unit; weight?: Way; reps?: Way }) {
  const { t, f } = useLang();
  const d = t.dose;
  const top = sets.reduce((a, b) => ((b.weight_kg ?? 0) > (a.weight_kg ?? 0) ? b : a));
  // Si las series con ese peso no son iguales, de la más floja a la mejor: 8-10.
  const counts = sets.filter((s) => s.weight_kg === top.weight_kg && s.reps).map((s) => s.reps!);
  const [low, high] = [Math.min(...counts), Math.max(...counts)];
  const amount = counts.length ? [low === high ? low : `${low}-${high}`, d.reps(high)] : top.duration_seconds ? [top.duration_seconds, d.seconds] : top.distance_meters ? [top.distance_meters, d.meters] : null;
  const said = (way?: Way) => way && <span className="sr-only">, {t.next[way]}</span>;
  return (
    <div className="dose">
      <p><b>{sets.length}</b> {d.sets(sets.length)}</p>
      {amount && <p data-way={reps}><b>{reps && <Arrow way={reps} />}{amount[0]}</b> {amount[1]}{said(reps)}</p>}
      {top.weight_kg ? <p data-way={weight}><b>{weight && <Arrow way={weight} />}{f.weight(top.weight_kg, unit)}</b> {d.weight}{said(weight)}</p> : null}
    </div>
  );
}
