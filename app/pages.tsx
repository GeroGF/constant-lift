"use client";

import { memo, useEffect, useState, type ReactNode } from "react";
import type { Tab } from "./tour";

/**
 * Las cuatro pestañas. Solo cuenta la que se ve; en el móvil, las demás se preparan cuando la
 * página ya está quieta y esperan pintadas debajo del fondo, para que al deslizar entren a la primera.
 */
export function usePages(ready: boolean, tab: Tab, changes: unknown[]) {
  const [waiting, setWaiting] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!ready || !matchMedia("(any-pointer: coarse)").matches) return;
    const timer = setTimeout(() => setWaiting(true), 700);
    return () => clearTimeout(timer);
  }, [ready]);
  // Las escondidas no se repintan con cada toque: se ponen al día un momento después.
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setVersion((v) => v + 1), 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, tab, ...changes]);
  return { waiting, of: (name: Tab) => ({ now: name === tab, waiting, version }) };
}

type Props = { now: boolean; waiting: boolean; version: number; room?: string; sky: string; children: ReactNode };

export const Page = memo(
  function Page({ now, waiting, room, sky, children }: Props) {
    if (!now && !waiting) return null;
    return (
      <>
        {/* El fondo de cada sala, listo debajo de la página para cuando se deslice. */}
        {waiting && <div className="next-room" data-room={room} data-sky={sky} />}
        <div className="page" data-now={now ? "" : undefined} data-warm={waiting ? "" : undefined} data-room={room} data-sky={sky} inert={!now}>{children}</div>
      </>
    );
  },
  (a, b) => !a.now && !b.now && a.waiting === b.waiting && a.version === b.version,
);
