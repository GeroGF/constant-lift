"use client";

import { useMemo, useState } from "react";
import { demoView, MOMENTS, type Moment } from "@/lib/demo";
import { Dashboard } from "../dashboard";
import { useLang } from "../lang";

export function Demo({ now, initial }: { now: number; initial: Moment }) {
  const { t, lang } = useLang();
  const [days, setDays] = useState<Moment>(initial);
  const view = useMemo(() => demoView(lang, days, now), [lang, days, now]);
  const at = MOMENTS.indexOf(days);
  const name = (d: Moment) => (d === "back" ? t.demo.back : d === 0 ? t.demo.inRhythm : t.trip.length(d));
  return (
    <>
      <section className="demo-bar" aria-label={t.demo.label}>
        <p>{t.demo.note} <a href="/api/auth/hevy/login">{t.landing.connect}</a></p>
        <div className="moments">
          <input type="range" min={0} max={MOMENTS.length - 1} value={at} aria-label={t.demo.choose} aria-valuetext={name(days)} style={{ "--fill": `${(at / (MOMENTS.length - 1)) * 100}%` } as React.CSSProperties} onChange={(e) => setDays(MOMENTS[Number(e.target.value)])} />
          <div aria-hidden="true">
            {MOMENTS.map((d) => <span key={d} data-on={d === days ? "" : undefined}>{name(d)}</span>)}
          </div>
        </div>
      </section>
      {/* La clave reinicia vacaciones, fase y lesión al cambiar de situación. */}
      <Dashboard key={`${days}-${lang}`} username="demo" demo celebrate={days === "back"} {...view} />
    </>
  );
}
