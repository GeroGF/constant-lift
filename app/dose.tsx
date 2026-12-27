"use client";

import type { PlannedSet, Unit } from "@/lib/comeback";
import { useLang } from "./lang";

/** Cuántas series, de cuánto y con qué peso, cada número con su nombre. `way` dice si el peso sube o baja. */
export function Dose({ sets, set, unit, way }: { sets: number; set: PlannedSet; unit: Unit; way?: "up" | "down" }) {
  const { t, f } = useLang();
  const d = t.dose;
  const amount = set.reps ? [set.reps, d.reps(set.reps)] : set.duration_seconds ? [set.duration_seconds, d.seconds] : set.distance_meters ? [set.distance_meters, d.meters] : null;
  return (
    <div className="dose">
      <p><b>{sets}</b> {d.sets(sets)}</p>
      {amount && <p><b>{amount[0]}</b> {amount[1]}</p>}
      {set.weight_kg ? (
        <p data-way={way}>
          <b>
            {way && <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={way === "up" ? "M8 14V2M3 7l5-5 5 5" : "M8 2v12M3 9l5 5 5-5"} /></svg>}
            {f.weight(set.weight_kg, unit)}
          </b> {d.weight}{way && <span className="sr-only">, {t.next[way]}</span>}
        </p>
      ) : null}
    </div>
  );
}
