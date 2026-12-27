"use client";

import { useRef } from "react";
import type { Coat, Look } from "@/lib/band";
import { catImage, coatImage, type Pose } from "@/lib/pose";
import { useLang } from "./lang";

export type Mood = "happy" | "sad" | "very-sad" | "broken" | "injured" | "away";

const MOODS: Mood[] = ["happy", "sad", "very-sad", "broken", "injured", "away"];

export function Mascot({ mood = "happy", band = "white", coat = "gray", pose = "press", waiting }: { mood?: Mood; band?: Look; coat?: Coat; pose?: Pose; waiting?: boolean }) {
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
    button.current?.querySelectorAll("[data-shown]").forEach((img) => img.animate(frames, { duration: sad ? 900 : 620, easing: "ease-out" }));
  }

  // Todas las imágenes de la cinta puesta se cargan a la vez para que el cambio sea instantáneo.
  return (
    <button ref={button} className="mascot" data-waiting={waiting ? "" : undefined} onClick={react} aria-label={sad ? t.mascot.comfort : t.mascot.rep}>
      {MOODS.map((m) => (
        <img key={m} src={catImage(m === "happy" ? pose : m, band)} alt="" width="720" height="650" data-shown={m === mood ? "" : undefined} />
      ))}
      {coat !== "gray" && MOODS.map((m) => (
        <img key={`${m}-coat`} src={coatImage(m === "happy" ? pose : m, coat)!} alt="" width="720" height="650" data-shown={m === mood ? "" : undefined} />
      ))}
    </button>
  );
}
