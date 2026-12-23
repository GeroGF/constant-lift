"use client";

import type { Unit } from "@/lib/comeback";

export function UnitToggle({ unit, onUnit }: { unit: Unit; onUnit: (unit: Unit) => void }) {
  return (
    <div className="units" role="group" aria-label="Weight unit">
      {(["kg", "lb"] as const).map((u) => (
        <button key={u} aria-pressed={unit === u} onClick={() => onUnit(u)}>{u}</button>
      ))}
    </div>
  );
}
