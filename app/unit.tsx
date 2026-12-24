"use client";

import type { Unit } from "@/lib/comeback";
import { useLang } from "./lang";

export function UnitToggle({ unit, onUnit }: { unit: Unit; onUnit: (unit: Unit) => void }) {
  const { t } = useLang();
  return (
    <div className="units" role="group" aria-label={t.unit}>
      {(["kg", "lb"] as const).map((u) => (
        <button key={u} aria-pressed={unit === u} onClick={() => onUnit(u)}>{u}</button>
      ))}
    </div>
  );
}
