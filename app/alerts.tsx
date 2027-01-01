"use client";

import { useEffect, useState } from "react";
import type { Unit } from "@/lib/gym";
import type { Note } from "@/lib/note";
import type { Marks } from "@/lib/marks";
import type { Phase } from "@/lib/phase";
import { useLang } from "./lang";
import { More } from "./more";
import { pushSupport, stillSubscribed, stopAlerts, subscribe } from "./push";

export type AlertsState = {
  push: boolean;
  /** La llave pública con la que este servidor manda avisos. */
  publicKey: string;
  /** Si el servidor también puede enviar correos. */
  mail: boolean;
  email?: string | null;
  confirmed?: boolean;
  pausedUntil?: string | null;
  /** Si falta, se le deja la sesión fácil en Hevy. */
  ready?: boolean;
  readyProblem?: "limit" | "scope" | null;
};
export const alertsOn = (a: AlertsState) => a.push || Boolean(a.email);

type Saved = { marks: Marks; phase: Phase | null; injured: boolean; note: Note | null; start: number | null; unit: Unit };
type Problem = "invalid" | "limit" | "expired" | "failed" | "blocked" | "none";

export const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** "¿Te aviso si faltas?": activar, pausar y, sobre todo, apagar con un toque. */
export function Alerts({ alerts, onAlerts, saved, days, showNote, demo }: {
  alerts: AlertsState; onAlerts: (a: AlertsState) => void; saved: Saved; days: number;
  /** El mensaje guardado no se enseña antes de tiempo. */
  showNote: boolean; demo?: boolean;
}) {
  const { t, f, lang } = useLang();
  const a = t.alerts;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [detail, setDetail] = useState("");
  const [showSteps, setShowSteps] = useState(false);
  const [byMail, setByMail] = useState(false);
  const [email, setEmail] = useState("");
  const [stopped, setStopped] = useState(false);

  // Los avisos también se pueden quitar desde los ajustes del móvil.
  useEffect(() => {
    if (!alerts.push) return;
    stillSubscribed().then((yes) => !yes && onAlerts({ ...alerts, push: false }), () => {});
    // Solo al abrir la página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save(what: object) {
    const res = await fetch("/api/alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...saved, ...what, lang, tz: timeZone() }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      onAlerts({ ...alerts, ...data });
      setStopped(false);
      setByMail(false);
    } else {
      setProblem(data.error in a.errors ? data.error : "failed");
      setDetail(String(data.detail ?? data.error ?? res.status));
    }
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setProblem(null);
    setDetail("");
    await action().catch((error) => {
      setProblem("failed");
      setDetail(`browser ${error?.name ?? ""}`);
    });
    setBusy(false);
  }

  const turnOn = () => {
    const support = pushSupport();
    if (support === "ios") return setShowSteps(true);
    if (support !== "ok") return setProblem(support);
    return run(async () => {
      const push = await subscribe(alerts.publicKey);
      if (push) await save({ push });
      else setProblem(Notification.permission === "denied" ? "blocked" : null);
    });
  };

  const stop = () =>
    run(async () => {
      if (!(await stopAlerts())) return setProblem("failed");
      onAlerts({ ...alerts, push: false, email: null, confirmed: false, pausedUntil: null, ready: false, readyProblem: null });
      setStopped(true);
    });

  const change = (what: { pause: boolean } | { ready: boolean; unit: Unit }) =>
    run(async () => {
      const res = await fetch("/api/alerts", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(what) });
      if (!res.ok) return setProblem("failed");
      onAlerts({ ...alerts, ...(await res.json()) });
    });

  const on = !demo && alertsOn(alerts);
  const paused = on && alerts.pausedUntil ? new Date(alerts.pausedUntil) : null;
  const pending = on && !alerts.push && !alerts.confirmed;
  const title = paused ? a.pausedTitle : pending ? a.pendingTitle : on ? a.onTitle : stopped ? a.stoppedTitle : a.title;
  const text = paused ? a.paused(f.shortDay(paused)) : pending ? a.pending(alerts.email ?? "") : alerts.push ? a.on : on ? a.onMail(alerts.email ?? "") : stopped ? a.stopped : null;

  return (
    <section className="alerts" aria-labelledby="alerts-title">
      <div>
        <h2 id="alerts-title">{title}</h2>
        <p role="status">{text}</p>
      </div>
        {on ? (
          <div className="alerts-buttons">
            <button className="button" disabled={busy} onClick={stop}>{a.stop}</button>
            {!pending && <button className="text-button" disabled={busy} onClick={() => change({ pause: !paused })}>{paused ? a.resume : a.pause}</button>}
          </div>
        ) : !demo && !byMail ? (
          <div className="alerts-buttons">
            <button className="button" disabled={busy} onClick={turnOn}>{a.turnOn}</button>
            {alerts.mail && <button className="text-button" onClick={() => setByMail(true)}>{a.byMail}</button>}
          </div>
        ) : !demo && (
          <form onSubmit={(e) => { e.preventDefault(); run(() => save({ email })); }}>
            <input type="email" required autoComplete="email" maxLength={254} placeholder={a.placeholder} aria-label={a.placeholder} value={email} onChange={(e) => setEmail(e.target.value)} />
            <button className="button" disabled={busy}>{a.send}</button>
          </form>
        )}
        {on && !paused && !pending && (
          <label className="switch">
            <input type="checkbox" role="switch" checked={alerts.ready ?? false} disabled={busy} onChange={(e) => change({ ready: e.target.checked, unit: saved.unit })} />
            {a.readySwitch}
          </label>
        )}
        {on && alerts.ready && alerts.readyProblem && <p className="problem">{t.session.errors[alerts.readyProblem]}</p>}
        {problem && <p className="problem" role="alert">{a.errors[problem]}{problem === "failed" && detail && ` (${detail})`}</p>}
        {showSteps && (
          <div className="ios" role="status">
            <h3>{a.ios.title}</h3>
            <ol>{a.ios.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          </div>
        )}
      <More label={on || demo ? t.more.example : t.more.stored}>
      {!on && <p>{a.text}</p>}
      {!on && !demo && <p className="muted small">{a.privacy}</p>}
      <figure className="phone" aria-label={a.example}>
        <div>
          <img src="/push-sad.png" alt="" width="52" height="52" />
          <p><strong>{t.says.off.title[0](Math.max(5, Math.min(days, 9)))}</strong>{alerts.ready || demo ? a.ready(t.kinds.legs.toLowerCase()) : showNote && saved.note ? t.note.push : a.first}</p>
          <p className="phone-actions" aria-hidden="true"><span>{t.replies.planned}</span><span>{a.stop}</span></p>
        </div>
      </figure>
      </More>
    </section>
  );
}
