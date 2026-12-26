"use client";

import { useEffect } from "react";

/** La franja de la hora y la batería toma el color de lo que hay justo debajo. Si no, se queda siempre celeste. */
export function StatusBar() {
  useEffect(() => {
    const root = document.documentElement;
    const probe = document.body.appendChild(document.createElement("i"));
    probe.hidden = true;
    const meta = document.head.appendChild(document.createElement("meta"));
    meta.name = "theme-color";
    const pen = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });

    let frame = 0;
    const paint = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!pen) return;
        const wall = getComputedStyle(root).getPropertyValue("--wall").trim();
        // El fondo y, encima, el velo que lo oscurece o lo suaviza.
        for (const name of wall ? ["--wall", "--shade"] : ["--top", "--veil"]) {
          probe.style.color = `var(${name})`;
          pen.fillStyle = getComputedStyle(probe).color;
          pen.fillRect(0, 0, 1, 1);
        }
        const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
        meta.content = `rgb(${r}, ${g}, ${b})`;
      });
    };
    paint();
    const watch = new MutationObserver(paint);
    watch.observe(root, { attributes: true, attributeFilter: ["data-sky", "data-room", "data-theme"] });
    const dark = matchMedia("(prefers-color-scheme: dark)");
    dark.addEventListener("change", paint);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      dark.removeEventListener("change", paint);
      probe.remove();
      meta.remove();
    };
  }, []);
  return null;
}
