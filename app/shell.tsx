"use client";

import type { Messages } from "@/lib/i18n";
import { LangPicker, useLang } from "./lang";
import { Mascot } from "./mascot";
import { ThemeToggle } from "./theme";

export type ErrorCode = keyof Messages["errors"];

export function Header({ username, connected = false }: { username?: string; connected?: boolean }) {
  const { t } = useLang();
  return (
    <header className="top">
      <div className="brand">
        <img className="face" src="/face.png" alt="" width="48" height="48" />
        <img className="wordmark" src="/wordmark.png" alt="Constant Lift" width="900" height="156" />
      </div>
      <LangPicker />
      <ThemeToggle />
      {connected && (
        <form action="/api/auth/hevy/logout" method="post">
          <button className="quiet" aria-label={t.header.disconnect} title={t.header.disconnect}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7M10 12h10M17 8.5l3.5 3.5-3.5 3.5" />
            </svg>
            <span>{t.header.disconnect}{username && <span className="username"> {username}</span>}</span>
          </button>
        </form>
      )}
    </header>
  );
}

export function Landing({ error }: { error?: ErrorCode }) {
  const { t } = useLang();
  return (
    <div className="gym">
      <img className="gym-photo" src="/gym.webp" alt="" width="1672" height="941" />
      <main>
        <Header />
        {error && <p className="notice" role="alert">{t.errors[error]}</p>}
        <section className="landing">
          <div className="says">
            <h1 lang="en">Don't drop it.</h1>
            <p>{t.landing.text}</p>
            <a className="button" href="/api/auth/hevy/login">{t.landing.connect}</a>
            <a className="try" href="/demo">{t.demo.open}</a>
          </div>
          <Mascot />
        </section>
        <p className="disclaimer">{t.landing.disclaimer}</p>
      </main>
    </div>
  );
}

export function NoWorkouts() {
  const { t } = useLang();
  return (
    <section className="scene">
      <div className="says">
        <h1>{t.empty.title}</h1>
        <p>{t.empty.text}</p>
      </div>
      <Mascot />
    </section>
  );
}
