import { useEffect, useRef } from "react";

/** Lo que ya se arrastra o se escribe, y no debe cambiar de pestaña. */
const BUSY = "input, textarea, select, dialog, .envelope, .bell-slider, .moments, .tabs, .tour";
/** Pegado al borde manda el móvil: ahí se desliza para volver atrás. */
const EDGE = 24;

/** Con una carta a medio escribir no se cambia: se perdería el texto. */
const writing = () => [...document.querySelectorAll("textarea")].some((t) => t.value.trim());

/** Deslizar con el dedo a un lado o a otro cambia de pestaña, como en una app. */
export function useSwipe(move: (step: 1 | -1) => void, tab: string) {
  const latest = useRef(move);
  const came = useRef(0);
  useEffect(() => {
    latest.current = move;
  });

  useEffect(() => {
    let from: { x: number; y: number; at: number } | null = null;
    const start = (e: TouchEvent) => {
      const { clientX: x, clientY: y } = e.touches[0];
      const free = e.touches.length === 1 && x > EDGE && x < innerWidth - EDGE && !(e.target as Element).closest?.(BUSY) && !document.querySelector("dialog[open]") && !writing();
      from = free ? { x, y, at: e.timeStamp } : null;
    };
    const end = (e: TouchEvent) => {
      if (!from) return;
      const dx = e.changedTouches[0].clientX - from.x;
      const dy = e.changedTouches[0].clientY - from.y;
      const quick = e.timeStamp - from.at < 700;
      from = null;
      // Un gesto rápido y claramente de lado: así no se confunde con bajar por la página.
      if (!quick || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 2) return;
      came.current = dx < 0 ? 1 : -1;
      latest.current(dx < 0 ? 1 : -1);
    };
    const cancel = () => void (from = null);
    addEventListener("touchstart", start, { passive: true });
    addEventListener("touchend", end, { passive: true });
    addEventListener("touchcancel", cancel);
    return () => {
      removeEventListener("touchstart", start);
      removeEventListener("touchend", end);
      removeEventListener("touchcancel", cancel);
    };
  }, []);

  // La pestaña nueva entra desde el lado hacia el que se deslizó.
  useEffect(() => {
    const step = came.current;
    came.current = 0;
    if (!step || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const el of document.querySelectorAll("main > :not(header, .tabs, .demo-bar, dialog, footer)")) {
      el.animate([{ translate: `${step * 3}rem 0`, opacity: 0 }, { translate: "0 0", opacity: 1 }], { duration: 230, easing: "ease-out" });
    }
  }, [tab]);
}
