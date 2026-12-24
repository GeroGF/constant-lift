"use client";

import { useMemo, useState } from "react";
import { demoView, SCENARIOS, type Scenario } from "@/lib/demo";
import { Dashboard } from "../dashboard";
import { useLang } from "../lang";

export function Demo({ now, initial }: { now: number; initial: Scenario }) {
  const { t, lang } = useLang();
  const [days, setDays] = useState<Scenario>(initial);
  const view = useMemo(() => demoView(lang, days, now), [lang, days, now]);
  return (
    <>
      <section className="demo-bar" aria-label={t.demo.label}>
        <p>{t.demo.note}</p>
        <div className="chips" role="group" aria-label={t.demo.choose}>
          {SCENARIOS.map((d) => (
            <button key={d} aria-pressed={days === d} aria-label={d === 0 ? undefined : t.whatIf.off(d)} onClick={() => setDays(d)}>{d === 0 ? t.demo.inRhythm : t.trip.length(d)}</button>
          ))}
        </div>
        <a href="/api/auth/hevy/login">{t.landing.connect}</a>
      </section>
      {/* La clave reinicia vacaciones, fase y lesión al cambiar de situación. */}
      <Dashboard key={days} username="demo" demo {...view} />
    </>
  );
}
