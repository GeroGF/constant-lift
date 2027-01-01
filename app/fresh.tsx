"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { dayKey } from "@/lib/calendar";

/** Volver enseguida no pregunta otra vez a Hevy. */
const PATIENCE = 10_000;

/**
 * La página se pone al día sola: al volver a ella después de entrenar, y en el momento en que
 * llega el aviso de un entreno guardado. No se recarga, así que nada de lo escrito se pierde.
 */
export function Fresh({ known, now }: { known: string[]; now: number }) {
  const router = useRouter();
  const latest = useRef({ known, now });
  useEffect(() => {
    latest.current = { known, now };
  });

  useEffect(() => {
    let asked = Date.now();
    let busy = false;
    /** Lo último que motivó una actualización, para no repetirla si Hevy tarda en enseñarlo. */
    let handled = "";

    async function ask(): Promise<string[] | null> {
      let res = await fetch("/api/latest");
      if (res.status === 401) {
        // El permiso dura una hora: se renueva sin salir de la página.
        await fetch("/api/auth/hevy/refresh", { redirect: "manual" });
        res = await fetch("/api/latest");
      }
      return res.ok ? (await res.json()).ids : null;
    }

    let timer: ReturnType<typeof setTimeout>;
    async function check(again = true) {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      asked = Date.now();
      try {
        const ids = await ask();
        if (!ids) return;
        const { known, now } = latest.current;
        const fresh = ids.filter((id) => !known.includes(id)).join();
        const anotherDay = dayKey(new Date(now)) !== dayKey(new Date());
        if ((fresh && fresh !== handled) || anotherDay) {
          handled = fresh;
          router.refresh();
        } else if (again) {
          // Quien vuelve muy rápido puede llegar antes de que Hevy termine de guardar.
          clearTimeout(timer);
          timer = setTimeout(() => check(false), 8_000);
        }
      } catch {
        // Sin conexión: se vuelve a mirar la próxima vez.
      } finally {
        busy = false;
      }
    }

    const back = () => void (Date.now() - asked > PATIENCE && check());
    const told = (e: MessageEvent) => {
      if (e.data?.type === "workout") check();
      // «Estaba planeado», desde el aviso: sin recargar, esta página lo desharía al guardar otra cosa.
      if (e.data?.type === "planned") location.reload();
    };
    document.addEventListener("visibilitychange", back);
    addEventListener("pageshow", back);
    addEventListener("focus", back);
    navigator.serviceWorker?.addEventListener("message", told);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", back);
      removeEventListener("pageshow", back);
      removeEventListener("focus", back);
      navigator.serviceWorker?.removeEventListener("message", told);
    };
  }, [router]);
  return null;
}
