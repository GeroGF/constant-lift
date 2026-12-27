"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLang } from "./lang";

export type Tab = "Home" | "Calendar" | "Trophies" | "What if";
type Step = { id: "hello" | "note" | "alerts" | "calendar" | "next" | "band" | "trophies" | "whatIf" | "again"; tab: Tab; at: string };

const STEPS: Step[] = [
  { id: "hello", tab: "Home", at: ".scene" },
  { id: "note", tab: "Home", at: ".note-card, .envelope" },
  { id: "alerts", tab: "Home", at: ".alerts" },
  { id: "calendar", tab: "Calendar", at: ".calendar" },
  { id: "next", tab: "Calendar", at: ".next" },
  { id: "band", tab: "Trophies", at: ".band-card" },
  { id: "trophies", tab: "Trophies", at: ".trophies" },
  { id: "whatIf", tab: "What if", at: ".what-if" },
  { id: "again", tab: "Home", at: ".help" },
];

/** El botón de la cabecera avisa a la página con esto. */
export const TOUR_EVENT = "tour";
const KEY = "tour";
export function tourSeen() {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    // Sin memoria saldría en cada visita: mejor que no salga.
    return true;
  }
}

/** Rupert enseña la página paso a paso, iluminando la parte de la que habla. */
export function Tour({ skip, letter, onTab, onClose }: {
  skip: Step["id"][];
  /** Si toca escribir la carta, si hay una esperando o si está guardada y no se ve. */
  letter: "write" | "waiting" | "sealed";
  onTab: (tab: Tab) => void; onClose: () => void }) {
  const { t } = useLang();
  const s = t.tour;
  const [steps] = useState(() => STEPS.filter((x) => !skip.includes(x.id)));
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const dialog = useRef<HTMLDialogElement>(null);
  const hole = useRef<HTMLDivElement>(null);
  const guide = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    onTab("Home");
    const d = dialog.current!;
    if (!d.open) d.showModal();
    try {
      localStorage.setItem(KEY, "seen");
    } catch {}
  }, []);

  function go(to: number) {
    onTab(steps[to].tab);
    setIndex(to);
    next.current?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    let frame = 0;
    let scrolled = false;
    const place = () => {
      // El botón «?» está en la cabecera, fuera de las pestañas.
      const target = step.id === "again" ? document.querySelector(step.at) : document.querySelector(".page[data-now]")?.querySelector(step.at);
      const g = guide.current!;
      if (!target) {
        hole.current!.dataset.off = "";
        hole.current!.removeAttribute("style");
        g.dataset.side = "center";
        delete g.dataset.top;
      } else {
        if (!scrolled) {
          scrolled = true;
          scrollBy({ top: target.getBoundingClientRect().top - (step.id === "hello" ? 60 : 24), behavior: "instant" });
        }
        const r = target.getBoundingClientRect();
        const pad = 8;
        // El gato de la cabecera asoma por encima de su bloque.
        const top = Math.max(r.top - (step.id === "hello" ? 44 : pad), 6);
        const bottom = Math.min(r.bottom + pad, innerHeight - 6);
        delete hole.current!.dataset.off;
        Object.assign(hole.current!.style, { left: `${Math.max(r.left - pad, 4)}px`, top: `${top}px`, width: `${Math.min(r.width + pad * 2, innerWidth - 8)}px`, height: `${Math.max(bottom - top, 0)}px` });
        // Rupert se pone donde menos tapa: al otro lado o, si no cabe, arriba.
        const narrow = r.width < innerWidth * 0.62 && innerWidth > 900;
        g.dataset.side = narrow ? (r.left + r.width / 2 < innerWidth / 2 ? "right" : "left") : "center";
        const free = innerHeight - bottom;
        if (!narrow && free < g.offsetHeight + 16 && top > g.offsetHeight + 16) g.dataset.top = "";
        else delete g.dataset.top;
      }
      frame = requestAnimationFrame(place);
    };
    place();
    return () => cancelAnimationFrame(frame);
  }, [step]);

  const [title, text] = step.id === "note" && letter !== "write" ? s[letter] : s.steps[step.id];
  const last = index === steps.length - 1;
  return (
    <dialog ref={dialog} className="tour" aria-labelledby="tour-title" aria-describedby="tour-text" onClose={onClose}>
      <div ref={hole} className="hole" data-off="" />
      <div ref={guide} className="guide" data-side="center">
        <img src="/rupert.webp" alt="" width="900" height="939" />
        <div className="bubble" key={step.id}>
          <h2 id="tour-title">{title}</h2>
          <p id="tour-text" aria-live="polite">{text}</p>
          <div className="guide-buttons">
            <button ref={next} className="button" autoFocus onClick={() => (last ? dialog.current!.close() : go(index + 1))}>{last ? s.done : s.next}</button>
            {index > 0 && <button className="text-button" onClick={() => go(index - 1)}>{s.back}</button>}
            {!last && <button className="text-button" onClick={() => dialog.current!.close()}>{s.skip}</button>}
            <span className="muted" aria-label={s.step(index + 1, steps.length)}>{index + 1}/{steps.length}</span>
          </div>
        </div>
      </div>
    </dialog>
  );
}
