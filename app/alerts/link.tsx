"use client";

import { useState } from "react";
import { useLang } from "../lang";
import { Mascot, type Mood } from "../mascot";

export type LinkAction = "confirm" | "planned" | "stop";
const MOOD: Record<LinkAction, Mood> = { confirm: "happy", planned: "happy", stop: "sad" };

/** Se llega desde un correo. Siempre hay que pulsar un botón: abrir el enlace no hace nada. */
export function MailLink({ act, token }: { act: LinkAction | null; token: string }) {
  const { t } = useLang();
  const [status, setStatus] = useState<"ask" | "busy" | "done" | "bad" | "failed">(act && token ? "ask" : "bad");

  async function go() {
    setStatus("busy");
    try {
      const res = await fetch(`/api/alerts/link?do=${act}&t=${encodeURIComponent(token)}`, { method: "POST" });
      setStatus(res.ok ? "done" : res.status < 500 ? "bad" : "failed");
    } catch {
      setStatus("failed");
    }
  }

  const words = act && t.link[act];
  const asking = status === "ask" || status === "busy" || status === "failed";
  return (
    <section className="scene">
      <div className="says">
        <h1>{!words || status === "bad" ? t.link.badTitle : status === "done" ? words.done : words.title}</h1>
        <p role="status">{!words || status === "bad" ? t.link.badText : status === "failed" ? t.alerts.errors.failed : status === "done" ? words.after : words.text}</p>
        <div className="replies">
          {words && asking && <button className="main" disabled={status === "busy"} onClick={go}>{words.button}</button>}
          <a href="/">{t.link.home}</a>
        </div>
      </div>
      <Mascot mood={status === "bad" ? "sad" : act ? MOOD[act] : "sad"} />
    </section>
  );
}
