"use client";

import { useRef } from "react";
import { useLang } from "./lang";

export type Mood = "happy" | "sad" | "very-sad" | "broken" | "injured" | "away";

const IMAGES: Record<Mood, string> = { happy: "/mascot.webp", sad: "/mascot-sad.webp", "very-sad": "/mascot-very-sad.webp", broken: "/mascot-broken.webp", injured: "/mascot-injured.webp", away: "/mascot-away.webp" };

export function Mascot({ mood = "happy" }: { mood?: Mood }) {
  const { t } = useLang();
  const sad = mood !== "happy" && mood !== "away";
  const button = useRef<HTMLButtonElement>(null);

  function react() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const frames = sad
      ? [{ transform: "none" }, { transform: "rotate(-2.5deg)" }, { transform: "rotate(2.5deg)" }, { transform: "rotate(-1.5deg)" }, { transform: "none" }]
      : [
          { transform: "none" },
          { transform: "scale(1.06, 0.9)", offset: 0.25 },
          { transform: "translateY(-9%) scale(0.96, 1.06) rotate(-3deg)", offset: 0.55 },
          { transform: "scale(1.04, 0.95)", offset: 0.82 },
          { transform: "none" },
        ];
    button.current?.querySelector("[data-shown]")?.animate(frames, { duration: sad ? 900 : 620, easing: "ease-out" });
  }

  // Todas las imágenes se cargan a la vez para que el cambio sea instantáneo.
  return (
    <button ref={button} className="mascot" onClick={react} aria-label={sad ? t.mascot.comfort : t.mascot.rep}>
      {(Object.keys(IMAGES) as Mood[]).map((m) => (
        <img key={m} src={IMAGES[m]} alt="" width="720" height="650" data-shown={m === mood ? "" : undefined} />
      ))}
    </button>
  );
}
