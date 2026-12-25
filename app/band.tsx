"use client";

import { BANDS, nextBand, WEEKS, type Look, type Progress, type Streak } from "@/lib/band";
import { useState } from "react";
import { useLang } from "./lang";
import { shareCard } from "./share";

export function Flame() {
  return (
    <svg className="fire" viewBox="0 0 48 56" width="60" height="70" aria-hidden="true">
      <path className="flame" d="M25 3c2 8 15 14 15 30a16 16 0 0 1-32 1c0-7 4-11 6-16 1 4 3 6 5 7 1-8 0-15 6-22Z" />
      <path className="ember" d="M24.5 28c1 5 7 7 7 14a7.5 7.5 0 0 1-15 0c0-6 6-8 8-14Z" />
    </svg>
  );
}

/** Las semanas seguidas y los días de esta. El fuego se enciende con el primer entreno de la semana. */
export function StreakCard({ streak, best, more, look, name }: { name: string; streak: Streak; best: number; more: boolean; look: Look }) {
  const { t, f } = useLang();
  const s = t.streak;
  const [state, setState] = useState<"busy" | "saved" | "failed" | null>(null);
  const count = `${streak.weeks}${more ? "+" : ""}`;
  async function share() {
    setState("busy");
    const result = await shareCard({ look, band: t.band.names[look], weeks: count, label: s.weeks(streak.weeks), name }).catch(() => "failed" as const);
    setState(result === "saved" || result === "failed" ? result : null);
  }
  const lit = streak.thisWeek.includes(true);
  const text = streak.frozen && streak.weeks > 0 ? s.frozen : streak.weeks === 0 ? s.start : lit ? s.done : s.risk;
  return (
    <section className="card pad streak" aria-label={s.label} data-lit={lit ? "" : undefined}>
      <div className="streak-top">
        <Flame />
        <p><strong>{count}</strong>{s.weeks(streak.weeks)}</p>
      </div>
      <ol>
        {f.weekdays.map((d, i) => (
          <li key={d} data-done={streak.thisWeek[i] ? "" : undefined}>
            <i aria-hidden="true">{streak.thisWeek[i] && <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4 4L19 7" /></svg>}</i>
            {d}{streak.thisWeek[i] && <span className="sr-only">, {s.trained}</span>}
          </li>
        ))}
      </ol>
      <p>{text}{best > streak.weeks && ` ${s.best(best)}`}</p>
      {streak.weeks > 0 && (
        <div className="share">
          <button className="button" disabled={state === "busy"} onClick={share}>{s.share}</button>
          {(state === "saved" || state === "failed") && <span role="status">{state === "saved" ? s.saved : s.failed}</span>}
        </div>
      )}
    </section>
  );
}

/** Las cintas ganadas, la siguiente y las que aún son sorpresa, y cuánto falta para subir. */
export function BandCard({ progress, isNew }: { progress: Progress; isNew: boolean }) {
  const { t } = useLang();
  const b = t.band;
  const { band, weeks, done, target } = progress;
  const next = nextBand(band);
  const from = WEEKS[band];
  // Lo que se lleva de esta semana también llena un trozo: así cada entreno se nota.
  const started = target > 0 && done < target ? done / target : 0;
  const percent = next ? ((weeks - from + started) / (WEEKS[next] - from)) * 100 : 100;
  return (
    <section id="band" className="card pad band-card" data-new={isNew ? "" : undefined} aria-labelledby="band-title">
      <div>
        <h2 id="band-title">{isNew ? b.fresh(b.names[band]) : b.names[band]}</h2>
        {target === 0 && weeks === 0 ? <p>{t.needWeeks}</p> : (
          <>
            <p>{next ? b.next(WEEKS[next] - weeks, b.names[next]) : b.top} {target > 0 && (done >= target ? b.counted : b.week(done, target))}</p>
            <div className="meter" aria-hidden="true"><i style={{ width: `${percent}%` }} /></div>
          </>
        )}
      </div>
      <ol className="bands">
        {BANDS.map((name, i) => {
          const secret = i > BANDS.indexOf(band) + 1;
          return (
            <li key={name} data-band={secret ? undefined : name} data-locked={weeks < WEEKS[name] ? "" : undefined} aria-current={name === band ? "step" : undefined}>
              {secret ? <b aria-hidden="true">?</b> : <i aria-hidden="true" />}
              <span className="sr-only">{secret ? b.secret : b.names[name]}: </span>
              <span>{WEEKS[name] === 0 ? b.start : WEEKS[name]}</span>
            </li>
          );
        })}
      </ol>
      <small>{b.rule}</small>
    </section>
  );
}
