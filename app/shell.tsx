"use client";

import { useEffect } from "react";
import type { Messages } from "@/lib/i18n";
import { Install } from "./install";
import { LangPicker, useLang } from "./lang";
import { ThemeToggle } from "./theme";
import { TOUR_EVENT } from "./tour";

export type ErrorCode = keyof Messages["errors"];

export function Header({ username, connected = false, help = false, join = false }: { username?: string; connected?: boolean; help?: boolean; join?: boolean }) {
  const { t } = useLang();
  return (
    <header className="top">
      <div className="brand">
        <img className="face" src="/face.png" alt="" width="48" height="48" />
        <img className="wordmark" src="/wordmark.png" alt="Constant Lift" width="900" height="156" />
      </div>
      <LangPicker />
      <ThemeToggle />
      {help && <button className="icon help" aria-label={t.tour.open} title={t.tour.open} onClick={() => dispatchEvent(new Event(TOUR_EVENT))}>?</button>}
      {join && (
        <a className="join" href="/api/auth/hevy/login" aria-label={t.landing.connect} title={t.landing.connect}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10 7V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-2M4 12h10M10.5 8.5 14 12l-3.5 3.5" />
          </svg>
          <span>{t.landing.connect}</span>
        </a>
      )}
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

const FEEDBACK = "https://www.reddit.com/user/Lumpy-Box4436/";

export function Footer() {
  const { t } = useLang();
  return (
    <footer className="disclaimer">
      <p>{t.landing.disclaimer}</p>
      <p><a href="/privacy">{t.privacy.link}</a> <a href={FEEDBACK}>{t.privacy.feedback}</a></p>
    </footer>
  );
}

/** Qué se guarda, dónde y cómo se borra. Si cambia lo que se guarda, cambia esto. */
export function Privacy() {
  const { t } = useLang();
  const p = t.privacy;
  return (
    <>
      <article className="card pad privacy">
        <h1>{p.title}</h1>
        <p>{p.short}</p>
        {p.parts.map(({ title, items }) => (
          <section key={title}>
            <h2>{title}</h2>
            <ul>{items.map((i) => <li key={i}>{i}</li>)}</ul>
          </section>
        ))}
        <p><a href={FEEDBACK}>{p.ask}</a></p>
        <a className="button" href="/">{p.back}</a>
      </article>
      <Footer />
    </>
  );
}

export function Landing({ error }: { error?: ErrorCode }) {
  const { t } = useLang();
  // Si Hevy no contestaba, recargar tiene que probar otra vez y no quedarse en el error.
  useEffect(() => {
    if (error === "down") history.replaceState(null, "", "/");
  }, [error]);
  return (
    <div className="gym">
      <img className="gym-photo" src="/gym.webp" alt="" width="1672" height="941" />
      <main>
        <Header />
        {error && <p className="notice" role="alert">{t.errors[error]}</p>}
        <section className="landing">
          <div className="says">
            <h1 lang="en">Don't drop it.</h1>
            <p className="what">{t.landing.what}</p>
            <a className="button" href="/api/auth/hevy/login">{t.landing.connect}</a>
            <a className="try" href="/demo">{t.demo.open}</a>
          </div>
          <div className="talk">
            <div className="bubble"><p><strong>{t.landing.hello}</strong>{t.landing.text}</p></div>
            <img src="/rupert.webp" alt="" width="900" height="939" />
          </div>
        </section>
        <Install place="corner" />
        <Footer />
      </main>
    </div>
  );
}

/** Quien acaba de llegar a Hevy: qué hace falta para empezar, y ánimo. */
export function NoWorkouts() {
  const { t } = useLang();
  const e = t.empty;
  return (
    <section className="lost hello">
      <div className="next-room" data-sky="day" />
      <img src="/rupert.webp" alt="" width="900" height="939" />
      <div className="bubble">
        <h1>{t.landing.hello}</h1>
        <p>{e.text}</p>
        <ol>{e.steps.map((s) => <li key={s}>{s}</li>)}</ol>
        <p><strong>{e.cheer}</strong></p>
        <a className="button" href="/demo">{e.demo}</a>
      </div>
    </section>
  );
}

/** Una dirección que no existe. */
export function Lost() {
  const { t } = useLang();
  return (
    <main>
      <Header />
      <section className="lost">
        <img src="/rupert.webp" alt="" width="900" height="939" />
        <div className="bubble">
          <h1>{t.lost.title}</h1>
          <p>{t.lost.text}</p>
          <a className="button" href="/">{t.privacy.back}</a>
        </div>
      </section>
      <Footer />
    </main>
  );
}
