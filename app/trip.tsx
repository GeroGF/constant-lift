"use client";

import { useEffect, useRef, useState } from "react";
import { daysFrom, MAX_TRIP, shiftDay, type Trip } from "@/lib/marks";
import { useLang } from "./lang";

const LENGTHS = [3, 7, 10, 14, 21];
const at = (key: string) => new Date(`${key}T12:00`);

/** Vacaciones en una pregunta: cuántos días. El calendario se va pintando a la vez. */
export function TripPlanner({ trip, editing, today, onTrip, onSave, onCancel }: {
  trip: Trip; editing: boolean; today: string;
  onTrip: (trip: Trip) => void; onSave: () => void; onCancel: () => void;
}) {
  const { t, f } = useLang();
  const panel = useRef<HTMLElement>(null);
  // Mientras se escribe, el campo puede quedarse vacío un momento.
  const [typed, setTyped] = useState<string | null>(null);
  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "nearest" });
  }, []);

  function setDays(days: number) {
    setTyped(null);
    onTrip({ ...trip, days: Math.min(MAX_TRIP, Math.max(1, days)) });
  }

  const starts = [
    { day: today, name: t.trip.today },
    { day: shiftDay(today, 1), name: t.trip.tomorrow },
  ];

  return (
    <section className="card pad trip" ref={panel} tabIndex={-1} aria-label={t.trip.label}>
      <h2>{t.trip.question}</h2>
      <div className="stepper">
        <button aria-label={t.trip.less} disabled={trip.days <= 1} onClick={() => setDays(trip.days - 1)}>−</button>
        <label>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_TRIP}
            aria-label={t.trip.daysAway}
            value={typed ?? trip.days}
            onFocus={(e) => e.target.select()}
            onBlur={() => setTyped(null)}
            onChange={(e) => {
              setTyped(e.target.value);
              const days = Math.floor(Number(e.target.value));
              if (days >= 1 && days <= MAX_TRIP) onTrip({ ...trip, days });
            }}
          />
          {t.trip.unit(trip.days)}
        </label>
        <button aria-label={t.trip.more} disabled={trip.days >= MAX_TRIP} onClick={() => setDays(trip.days + 1)}>+</button>
      </div>
      <div className="chips" role="group" aria-label={t.trip.lengths}>
        {LENGTHS.map((l) => (
          <button key={l} aria-pressed={trip.days === l} onClick={() => setDays(l)}>{t.trip.length(l)}</button>
        ))}
      </div>

      <h3>{t.trip.starting}</h3>
      <div className="chips" role="group" aria-label={t.trip.firstDay}>
        {starts.map((s) => (
          <button key={s.name} aria-pressed={trip.from === s.day} onClick={() => onTrip({ ...trip, from: s.day })}>{s.name}</button>
        ))}
        <input
          type="date"
          aria-label={t.trip.firstDay}
          value={trip.from}
          min={shiftDay(today, -365)}
          max={shiftDay(today, 365)}
          onChange={(e) => {
            const away = e.target.value ? daysFrom(today, e.target.value) : NaN;
            if (Math.abs(away) <= 365) onTrip({ ...trip, from: e.target.value });
          }}
        />
      </div>

      <p className="back" aria-live="polite">
        <span>{t.trip.back}</span>
        <strong>{f.longDay(at(shiftDay(trip.from, trip.days)))}</strong>
      </p>
      <div className="trip-actions">
        <button className="button" onClick={onSave}>{editing ? t.trip.saveChanges : t.trip.save(trip.days)}</button>
        <button className="text-button" onClick={onCancel}>{t.trip.cancel}</button>
      </div>
    </section>
  );
}

/** Lo que se ve al tocar un día de vacaciones ya apuntado. */
export function TripCard({ trip, today, onEdit, onRemove }: { trip: Trip; today: string; onEdit: () => void; onRemove: () => void }) {
  const { t, f } = useLang();
  const last = shiftDay(trip.from, trip.days - 1);
  return (
    <section className="card pad trip" aria-live="polite">
      <h2>{t.trip.away(trip.days)}</h2>
      <p className="muted">{f.capital(trip.days === 1 ? f.longDay(at(trip.from)) : t.trip.range(f.longDay(at(trip.from)), f.longDay(at(last))))}. {last < today ? t.trip.past : t.trip.coming}</p>
      <div className="trip-actions">
        <button className="button" onClick={onEdit}>{t.trip.change}</button>
        <button className="text-button" onClick={onRemove}>{t.trip.remove}</button>
      </div>
    </section>
  );
}
