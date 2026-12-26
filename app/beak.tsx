"use client";

import { useLayoutEffect, useRef } from "react";

/** El pico de un bloque que se abre: apunta al botón que lo abrió (`aria-controls`). */
export function Beak({ of }: { of: string }) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const beak = ref.current!;
    const box = beak.parentElement!;
    const button = document.querySelector(`[aria-controls="${of}"]`);
    if (!button) return;
    const place = () => {
      const b = button.getBoundingClientRect();
      const p = box.getBoundingClientRect();
      const middle = b.left + b.width / 2 - p.left;
      beak.style.left = `${Math.min(Math.max(middle, 30), p.width - 30)}px`;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(box);
    return () => observer.disconnect();
  }, [of]);
  return <i ref={ref} className="beak" aria-hidden="true" />;
}
