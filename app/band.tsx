"use client";

import { BANDS, nextBand, WEEKS, type Look, type Progress, type Streak } from "@/lib/band";
import { useState } from "react";
import { More } from "./more";
import { useLang } from "./lang";
import { shareCard, type Card } from "./share";

export function Flame() {
  return (
    <svg className="fire" viewBox="0 0 48 56" width="60" height="70" aria-hidden="true">
      <path className="flame" d="M25 3c2 8 15 14 15 30a16 16 0 0 1-32 1c0-7 4-11 6-16 1 4 3 6 5 7 1-8 0-15 6-22Z" />
      <path className="ember" d="M24.5 28c1 5 7 7 7 14a7.5 7.5 0 0 1-15 0c0-6 6-8 8-14Z" />
    </svg>
  );
}

/** Dibuja la imagen y abre el menú de compartir, o la descarga. */
export function ShareButton({ card, label }: { card: Card; label: string }) {
  const s = useLang().t.streak;
  const [state, setState] = useState<"busy" | "saved" | "failed" | null>(null);
  async function share() {
    setState("busy");
    const result = await shareCard(card).catch(() => "failed" as const);
    setState(result === "saved" || result === "failed" ? result : null);
  }
  return (
    <div className="share">
      <button className="button" disabled={state === "busy"} onClick={share}>{label}</button>
      {(state === "saved" || state === "failed") && <span role="status">{state === "saved" ? s.saved : s.failed}</span>}
    </div>
  );
}

/** Las semanas seguidas y los días de esta. El fuego se enciende con el primer entreno de la semana. */
export function StreakCard({ streak, best, count, card }: { streak: Streak; best: number; count: string; card: Card }) {
  const { t, f } = useLang();
  const s = t.streak;
  const lit = streak.thisWeek.includes(true);
  const text = streak.frozen && streak.weeks > 0 ? s.frozen : streak.weeks === 0 ? s.start : lit ? "" : s.risk;
  return (
    <section className="streak" aria-label={s.label} data-lit={lit ? "" : undefined}>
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
      {(text || best > streak.weeks) && <p>{text}{best > streak.weeks && ` ${s.best(best)}`}</p>}
      {streak.weeks > 0 && <ShareButton card={card} label={s.share} />}
    </section>
  );
}

/** Las cintas ganadas, la siguiente y las que aún son sorpresa, y cuánto falta para subir. */
export function BandCard({ progress, isNew, look }: { progress: Progress; isNew: boolean; look: Look }) {
  const { t } = useLang();
  const b = t.band;
  const { band, weeks, done, target } = progress;
  const next = nextBand(band);
  // La semana de la vuelta se lleva la del amanecer, y después vuelve la propia.
  const back = look === "sunrise";
  const worn: Look = back ? "sunrise" : band;
  // Siempre tres: normalmente la anterior, la puesta y la siguiente. Las que faltan por ganar, en sombra.
  const at = BANDS.indexOf(band);
  const start = Math.min(Math.max(at - 1, 0), BANDS.length - 3);
  const row: Look[] = back ? ["sunrise", ...BANDS.slice(at, at + 2)] : BANDS.slice(start, start + 3);
  const from = WEEKS[band];
  // Lo que se lleva de esta semana también llena un trozo: así cada entreno se nota.
  const started = target > 0 && done < target ? done / target : 0;
  const percent = next ? ((weeks - from + started) / (WEEKS[next] - from)) * 100 : 100;
  return (
    <section id="band" className="band-card" data-new={isNew && !back ? "" : undefined} aria-labelledby="band-title">
      <div>
        <h2 id="band-title">{isNew && !back ? b.fresh(b.names[band]) : b.names[worn]}</h2>
        {target === 0 && weeks === 0 ? <p>{t.needWeeks}</p> : (
          <>
            <p>{back && `${b.returns(b.names[band])} `}{next ? b.next(WEEKS[next] - weeks) : b.top} {target > 0 && (done >= target ? b.counted : b.week(done, target))}</p>
            <div className="meter" aria-hidden="true"><i style={{ width: `${percent}%` }} /></div>
          </>
        )}
        <More label={t.more.rules}><p>{b.rule}</p></More>
      </div>
      <ol className="bands" data-worn={row.indexOf(worn)}>
        {row.map((name) => {
          const secret = name !== "sunrise" && BANDS.indexOf(name) > at;
          return (
            <li key={name} data-secret={secret ? "" : undefined} aria-current={name === worn ? "step" : undefined}>
              <div className="belt"><img src={`/headbands/${name}.webp`} alt="" width="320" height="118" />{secret && <b aria-hidden="true">?</b>}</div>
              <strong>{secret ? b.secret : b.names[name]}</strong>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
