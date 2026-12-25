"use client";

import { useRef, useState } from "react";
import { buildMail } from "@/lib/alerts/mail";
import type { Marks } from "@/lib/marks";
import type { Phase } from "@/lib/phase";
import { useLang } from "./lang";

export type AlertsState = { state: "off" | "pending" | "on"; email?: string };
type Saved = { marks: Marks; phase: Phase | null; injured: boolean };

export const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** "¿Te escribo si faltas?": pedir el correo, confirmarlo y apagarlo. */
export function Alerts({ alerts, onAlerts, saved, days, demo }: {
  alerts: AlertsState; onAlerts: (a: AlertsState) => void; saved: Saved; days: number; demo?: boolean;
}) {
  const { t, lang } = useLang();
  const a = t.alerts;
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<keyof typeof a.errors | null>(null);
  const preview = useRef<HTMLDialogElement>(null);
  const [html, setHtml] = useState("");

  async function turnOn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...saved, email, lang, tz: timeZone() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onAlerts(data);
        setEditing(false);
      } else {
        setError(data.error in a.errors ? data.error : "failed");
      }
    } catch {
      setError("failed");
    }
    setBusy(false);
  }

  async function turnOff() {
    setBusy(true);
    setError(null);
    const ok = await fetch("/api/alerts", { method: "DELETE" }).then((r) => r.ok, () => false);
    if (ok) onAlerts({ state: "off" });
    else setError("failed");
    setBusy(false);
  }

  function showExample() {
    const mail = buildMail({ kind: "break", level: 1, days: Math.max(5, Math.min(days, 9)) }, lang, window.location.origin, "example");
    setHtml(mail.html);
    preview.current?.showModal();
  }

  const asking = !demo && (alerts.state === "off" || editing);
  return (
    <section className="alerts" aria-labelledby="alerts-title">
      <div>
        <h2 id="alerts-title">{alerts.state === "on" ? a.onTitle : alerts.state === "pending" ? a.pendingTitle : a.title}</h2>
        <p role="status">{alerts.state === "on" ? a.on(alerts.email ?? "") : alerts.state === "pending" ? a.pending(alerts.email ?? "") : a.text}</p>
        {error && <p className="problem" role="alert">{a.errors[error]}</p>}
      </div>
      {asking && (
        <form onSubmit={turnOn}>
          <input type="email" required autoComplete="email" maxLength={254} placeholder={a.placeholder} aria-label={a.placeholder} value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="button" disabled={busy}>{a.turnOn}</button>
          <small>{a.privacy}</small>
        </form>
      )}
      <div className="alerts-links">
        <button className="text-button" onClick={showExample}>{a.example}</button>
        {alerts.state !== "off" && !editing && <button className="text-button" onClick={() => setEditing(true)}>{a.change}</button>}
        {alerts.state !== "off" && <button className="text-button" disabled={busy} onClick={turnOff}>{a.turnOff}</button>}
      </div>
      <dialog ref={preview} aria-label={a.example} onClick={(e) => e.target === e.currentTarget && preview.current?.close()}>
        <button className="icon" aria-label={a.close} onClick={() => preview.current?.close()}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        {html && <iframe title={a.example} srcDoc={html} sandbox="" />}
      </dialog>
    </section>
  );
}
