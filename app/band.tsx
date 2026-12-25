"use client";

import { BANDS, nextBand, WEEKS, type Band, type Look, type Streak } from "@/lib/band";
import { useLang } from "./lang";

export function Flame() {
  return (
    <svg className="fire" viewBox="0 0 48 56" width="60" height="70" aria-hidden="true">
      <path className="flame" d="M25 3c2 8 15 14 15 30a16 16 0 0 1-32 1c0-7 4-11 6-16 1 4 3 6 5 7 1-8 0-15 6-22Z" />
      <path className="ember" d="M24.5 28c1 5 7 7 7 14a7.5 7.5 0 0 1-15 0c0-6 6-8 8-14Z" />
    </svg>
  );
}

/** Las semanas seguidas y los días de esta. El fuego se enciende con el primer entreno de la semana. */
export function StreakCard({ streak, best, more }: { streak: Streak; best: number; more: boolean }) {
  const { t, f } = useLang();
  const s = t.streak;
  const lit = streak.thisWeek.includes(true);
  const text = streak.frozen && streak.weeks > 0 ? s.frozen : streak.weeks === 0 ? s.start : lit ? s.done : s.risk;
  return (
    <section className="card pad streak" aria-label={s.label} data-lit={lit ? "" : undefined}>
      <div className="streak-top">
        <Flame />
        <p><strong>{streak.weeks}{more && "+"}</strong>{s.weeks(streak.weeks)}</p>
      </div>
      <ol>
        {f.weekdays.map((d, i) => (
          <li key={d} data-done={streak.thisWeek[i] ? "" : undefined}>
            <i aria-hidden="true">{streak.thisWeek[i] && <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4 4L19 7" /></svg>}</i>
            {d}{streak.thisWeek[i] && <span className="sr-only">, {t.reasons.trained}</span>}
          </li>
        ))}
      </ol>
      <p>{text}{best > streak.weeks && ` ${s.best(best)}`}</p>
    </section>
  );
}

/** Las cintas ganadas, la siguiente y las que aún son sorpresa; la que se lleva puesta y cuánto falta para la siguiente. */
export function BandCard({ band, look, weeks, isNew }: { band: Band; look: Look; weeks: number; isNew: boolean }) {
  const { t } = useLang();
  const b = t.band;
  const next = nextBand(band);
  const from = WEEKS[band];
  const percent = next ? ((weeks - from) / (WEEKS[next] - from)) * 100 : 100;
  return (
    <section id="band" className="card pad band-card" data-new={isNew ? "" : undefined} aria-labelledby="band-title">
      <div>
        <h2 id="band-title">{isNew ? b.fresh(b.names[look]) : b.names[look]}</h2>
        <p>{next ? b.next(WEEKS[next] - weeks, b.names[next]) : b.top}</p>
        <div className="meter" aria-hidden="true"><i style={{ width: `${percent}%` }} /></div>
      </div>
      <ol className="bands">
        {BANDS.map((name, i) => {
          const secret = i > BANDS.indexOf(band) + 1;
          const shown = name === band ? look : name;
          return (
            <li key={name} data-band={secret ? undefined : shown} data-locked={weeks < WEEKS[name] ? "" : undefined} aria-current={name === band ? "step" : undefined}>
              {secret ? <b aria-hidden="true">?</b> : <i aria-hidden="true" />}
              <span className="sr-only">{secret ? b.secret : b.names[shown]}: </span>
              <span>{WEEKS[name] === 0 ? b.start : WEEKS[name]}</span>
            </li>
          );
        })}
      </ol>
      <small>{b.rule}</small>
    </section>
  );
}
