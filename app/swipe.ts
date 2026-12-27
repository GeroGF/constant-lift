import { useEffect, useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";

/** Lo que ya se arrastra o se escribe, y no debe cambiar de pestaña. */
const BUSY = "input, textarea, select, dialog, .envelope, .bell-slider, .moments, .tabs, .tour";
/** Pegado al borde manda el móvil: ahí se desliza para volver atrás. */
const EDGE = 24;
const EASE = "cubic-bezier(0.22, 0.8, 0.3, 1)";

type Swipe = {
  /** La pestaña de ahora, contando desde cero. */
  at: number;
  locked: boolean;
  /** Cambia de pestaña y deja la página a esa altura. */
  go: (index: number, top: number) => void;
};

const $ = (selector: string) => document.querySelector<HTMLElement>(selector);
const pillAt = (x: number, width: number) => `translateX(${x}px) scaleX(${width / 100})`;
const shift = (x: number, y = 0) => `translate3d(${x}px, ${y}px, 0)`;

/** Coloca las páginas que esperan justo donde quedarán, y la marca debajo de su pestaña. */
function place(at: number) {
  const box = $(".pages");
  const pill = $(".pill");
  if (!box || !pill) return;
  const { left, top, width } = box.getBoundingClientRect();
  for (const [name, value] of [["--x", left], ["--y", top + scrollY], ["--w", width]] as const) box.style.setProperty(name, `${value}px`);
  const button = document.querySelectorAll<HTMLElement>(".tabs button")[at];
  pill.style.transform = pillAt(button.offsetLeft, button.offsetWidth);
}

/**
 * Las pestañas, una al lado de la otra: la página va pegada al dedo, la vecina entra a la vez
 * y al soltar encaja en la más cercana. Se mueve sin pasar por React hasta que encaja.
 * Todo lo que asoma ya está pintado de antes (ver `Page`): aquí solo se cambia de sitio.
 */
export function useSwipe(options: Swipe) {
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  // Dónde esperan las vecinas y dónde va la marca de la barra. Cambia al girar el móvil o de idioma.
  useLayoutEffect(() => {
    place(latest.current.at);
    const watch = new ResizeObserver(() => !$(".tabs")?.hasAttribute("data-moving") && place(latest.current.at));
    for (const el of [$(".tabs"), $("main > header"), $("main > .demo-bar"), $(".pages")]) if (el) watch.observe(el);
    return () => watch.disconnect();
  });

  useEffect(() => {
    let from: { x: number; y: number } | null = null;
    let drag: ReturnType<typeof begin> | null = null;
    /** Termina de golpe el encaje en marcha, para poder encadenar gestos. */
    let settle: (() => void) | null = null;
    /** El fondo que asoma en este gesto. */
    let shown: HTMLElement | null = null;

    /** Prepara la página de ahora y las vecinas. Todo lo que se mueve se mide una vez, aquí. */
    function begin() {
      const { at } = latest.current;
      place(at);
      const nav = $(".tabs")!;
      const pages = [...document.querySelectorAll<HTMLElement>(".pages > .page")];
      const rooms = [...document.querySelectorAll<HTMLElement>(".pages > .next-room")];
      const now = pages[at];
      const header = $("main > header");
      const bar = $("main > .demo-bar");
      const width = innerWidth;
      const scroll = scrollY;
      const box = header!.getBoundingClientRect();
      // Si la cabecera ya no se ve, vuelve con la página nueva, que empieza por arriba.
      const top = box.bottom > 8 ? scroll : 0;
      const buttons = [...nav.querySelectorAll<HTMLElement>("button")];
      const spots = buttons.map((b) => ({ x: b.offsetLeft, w: b.offsetWidth }));
      // «¿Y si…?» no lleva la barra de la demo: sus páginas empiezan más arriba.
      const barHidden = bar !== null && at === pages.length - 1;
      if (bar && barHidden) {
        bar.dataset.peek = "";
        bar.style.width = `${now.offsetWidth}px`;
      }
      const barStyle = bar && getComputedStyle(bar);
      const barHeight = bar ? bar.offsetHeight + parseFloat(barStyle!.marginTop) + parseFloat(barStyle!.marginBottom) : 0;
      const pill = $(".pill")!;
      nav.dataset.moving = "";
      let room: HTMLElement | null = null;
      let next: HTMLElement | null = null;
      let side = 0;
      let x = 0;

      /** Quién se mueve y hasta dónde, con la página de ahora en `x`. */
      function places(x: number): [HTMLElement, string][] {
        const list: [HTMLElement, string][] = [[now, shift(x)]];
        const other = x + side * width;
        const toWhatIf = at + side === pages.length - 1;
        if (next && room) {
          const lift = bar ? (barHidden ? barHeight : toWhatIf ? -barHeight : 0) : 0;
          list.push([next, shift(other, lift - top)], [room, shift(other)]);
          if (header && top !== scroll) list.push([header, shift(other, scroll)]);
        }
        if (bar) {
          if (barHidden) list.push([bar, shift(next ? other : width, scroll - top)]);
          else if (next && toWhatIf) list.push([bar, shift(x)]);
          else if (next && top !== scroll) list.push([bar, shift(other, scroll)]);
        }
        const part = Math.min(1, Math.abs(x) / width);
        const a = spots[at];
        const b = next ? spots[at + side] : a;
        list.push([pill, pillAt(a.x + (b.x - a.x) * part, a.w + (b.w - a.w) * part)]);
        return list;
      }

      function choose(to: number) {
        if (to === side) return;
        for (const el of [next, room]) {
          el?.removeAttribute("data-peek");
          if (el) el.style.transform = "";
        }
        side = to;
        next = pages[at + side] ?? null;
        room = next && rooms[at + side];
        shown = room;
        for (const el of [next, room]) el?.setAttribute("data-peek", "");
      }

      function light(x: number) {
        const to = next && Math.abs(x) > width / 2 ? at + side : at;
        buttons.forEach((b, i) => b.toggleAttribute("data-lit", i === to));
      }

      function move(dx: number) {
        if (dx !== 0) choose(dx < 0 ? 1 : -1);
        // Al final no hay nada más: cede un poco y vuelve.
        x = next ? Math.max(-width, Math.min(width, dx)) : dx * 0.22;
        for (const [el, transform] of places(x)) el.style.transform = transform;
        light(x);
      }

      function clean() {
        for (const el of [now, next, header, bar, room]) if (el) el.style.transform = "";
        next?.removeAttribute("data-peek");
        bar?.removeAttribute("data-peek");
        if (bar) bar.style.width = "";
        delete nav.dataset.moving;
        buttons.forEach((b) => b.removeAttribute("data-lit"));
      }

      /** Encaja en la vecina o vuelve. `speed` es la del dedo al soltar, en píxeles por milisegundo. */
      function end(speed: number) {
        const toward = speed * -side;
        const change = next !== null && toward > -0.25 && (Math.abs(x) > width * 0.38 || toward > 0.3);
        const goal = change ? -side * width : 0;
        const start = places(x);
        const finish = places(goal);
        light(goal);
        const time = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : Math.max(150, Math.min(320, Math.abs(goal - x) / Math.max(1.1, Math.abs(speed))));
        const moves = start.map(([el, transform], i) => el.animate([{ transform }, { transform: finish[i][1] }], { duration: time, easing: EASE, fill: "forwards" }));
        let done = false;
        const settled = () => {
          if (done) return;
          done = true;
          settle = null;
          // Primero se deja todo donde acabó, para que quitar la animación no enseñe el principio.
          for (const [el, transform] of finish) el.style.transform = transform;
          for (const m of moves) m.cancel();
          if (change) flushSync(() => latest.current.go(at + side, top));
          clean();
          if (change) scrollTo({ top, behavior: "instant" });
          // La sala nueva ya está en el fondo cuando esta copia vuelve a su sitio.
          const used = room;
          shown = null;
          requestAnimationFrame(() => requestAnimationFrame(() => used !== shown && used?.removeAttribute("data-peek")));
        };
        settle = settled;
        moves[0].finished.then(settled, () => {});
      }

      light(0);
      return { move, end, cancel: () => end(0) };
    }

    const start = (e: TouchEvent) => {
      settle?.();
      if (e.touches.length > 1) {
        from = null;
        drag?.cancel();
        drag = null;
        return;
      }
      const { clientX: x, clientY: y } = e.touches[0];
      const free = !latest.current.locked && x > EDGE && x < innerWidth - EDGE && !(e.target as Element).closest?.(BUSY) && !$("dialog[open]");
      from = free ? { x, y } : null;
    };

    let trail: { x: number; at: number }[] = [];
    let frame = 0;
    let dx = 0;
    const move = (e: TouchEvent) => {
      if (!from) return;
      const { clientX: x, clientY: y } = e.touches[0];
      if (!drag) {
        const [across, down] = [Math.abs(x - from.x), Math.abs(y - from.y)];
        if (across < 8 && down < 8) return;
        // Bajar por la página manda: solo se engancha si va claramente de lado.
        if (across < down * 1.3) return void (from = null);
        from.x = x;
        trail = [];
        drag = begin();
      }
      if (e.cancelable) e.preventDefault();
      dx = x - from.x;
      trail.push({ x, at: e.timeStamp });
      trail = trail.filter((p) => e.timeStamp - p.at < 90);
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        drag?.move(dx);
      });
    };

    const stop = (e: TouchEvent) => {
      from = null;
      if (!drag) return;
      cancelAnimationFrame(frame);
      frame = 0;
      drag.move(dx);
      const first = trail[0];
      const last = trail.at(-1);
      // Si el dedo se quedó quieto antes de soltar, ya no lleva impulso.
      const still = !last || e.timeStamp - last.at > 80;
      const speed = still || last === first ? 0 : (last.x - first.x) / Math.max(1, last.at - first.at);
      if (e.type === "touchcancel") drag.cancel();
      else drag.end(speed);
      drag = null;
    };

    addEventListener("touchstart", start, { passive: true });
    addEventListener("touchmove", move, { passive: false });
    addEventListener("touchend", stop, { passive: true });
    addEventListener("touchcancel", stop);
    return () => {
      settle?.();
      cancelAnimationFrame(frame);
      removeEventListener("touchstart", start);
      removeEventListener("touchmove", move);
      removeEventListener("touchend", stop);
      removeEventListener("touchcancel", stop);
    };
  }, []);
}
