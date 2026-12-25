"use client";

import { useEffect, useRef } from "react";

const COLORS = ["#ffd34f", "#ff8a1f", "#5d86e8", "#7fd49a", "#c9b6f7", "#ffb3cf", "#5fcfca"];

/** Confeti durante unos segundos. No sale si la persona ha pedido menos movimiento. */
export function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const c = canvas.getContext("2d");
    if (!c || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const w = (canvas.width = innerWidth);
    const h = (canvas.height = innerHeight);
    // Dos chorros desde abajo a los lados y una lluvia desde arriba.
    const bits = Array.from({ length: 170 }, (_, i) => {
      const side = i % 3;
      return {
        x: side === 0 ? 0 : side === 1 ? w : Math.random() * w,
        y: side === 2 ? -20 - Math.random() * h * 0.5 : h * 0.75,
        vx: side === 0 ? 3 + Math.random() * 9 : side === 1 ? -3 - Math.random() * 9 : Math.random() * 2 - 1,
        vy: side === 2 ? 2 + Math.random() * 2 : -9 - Math.random() * 11,
        size: 6 + Math.random() * 8,
        turn: Math.random() * 6,
        spin: Math.random() * 0.3 - 0.15,
        color: COLORS[i % COLORS.length],
        round: i % 4 === 0,
      };
    });
    let frame = 0;
    let last = performance.now();
    const start = last;
    function draw(now: number) {
      const step = Math.min(3, (now - last) / 16.7);
      last = now;
      c!.clearRect(0, 0, w, h);
      c!.globalAlpha = Math.min(1, Math.max(0, (5200 - (now - start)) / 900));
      for (const b of bits) {
        b.vy = Math.min(4.5, b.vy + 0.28 * step);
        b.vx *= 0.985 ** step;
        b.x += b.vx * step;
        b.y += b.vy * step;
        b.turn += b.spin * step;
        c!.save();
        c!.translate(b.x, b.y);
        c!.rotate(b.turn);
        c!.scale(1, Math.cos(b.turn * 2));
        c!.fillStyle = b.color;
        if (b.round) {
          c!.beginPath();
          c!.arc(0, 0, b.size / 2, 0, 7);
          c!.fill();
        } else c!.fillRect(-b.size / 2, -b.size / 3, b.size, b.size / 1.5);
        c!.restore();
      }
      if (now - start < 5200) frame = requestAnimationFrame(draw);
      else c!.clearRect(0, 0, w, h);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas ref={ref} className="confetti" aria-hidden="true" />;
}
