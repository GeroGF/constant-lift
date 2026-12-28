"use client";

import { useEffect, useRef, useState } from "react";
import { useLang } from "./lang";
import { isInstalled, isIos } from "./push";

/** Lo que da el navegador cuando deja instalar con un botón: Chrome y Edge, no Safari ni Firefox. */
type Installer = Event & { prompt: () => Promise<unknown> };
declare global {
  interface Window { installer?: Installer }
}

type Device = "ios" | "android" | "computer";

const INSTALLED = "installed";
const HIDDEN = "install-hidden";
const remembers = (key: string) => {
  try { return localStorage.getItem(key) !== null; } catch { return false; }
};
const remember = (key: string) => {
  try { localStorage.setItem(key, "1"); } catch {}
};

/** El botón de la portada y la tarjeta de junto a los avisos. Al abrir la app desde su icono no salen. */
export function Install({ place }: { place: "corner" | "card" }) {
  const { t } = useLang();
  const i = t.install;
  const dialog = useRef<HTMLDialogElement>(null);
  // Nada hasta saber dónde se abre: el servidor no puede.
  const [device, setDevice] = useState<Device | null>(null);
  const [installer, setInstaller] = useState<Installer | null>(null);

  useEffect(() => {
    if (isInstalled()) remember(INSTALLED);
    if (remembers(INSTALLED) || (place === "card" && remembers(HIDDEN))) return;
    setDevice(isIos() ? "ios" : /Android/.test(navigator.userAgent) ? "android" : "computer");
    const ready = () => setInstaller(window.installer ?? null);
    const done = () => {
      remember(INSTALLED);
      dialog.current?.close();
      setDevice(null);
    };
    ready();
    addEventListener("installer", ready);
    addEventListener("appinstalled", done);
    return () => {
      removeEventListener("installer", ready);
      removeEventListener("appinstalled", done);
    };
  }, [place]);

  // El permiso del navegador vale para una sola vez.
  const install = () => {
    window.installer = undefined;
    setInstaller(null);
    installer?.prompt().catch(() => {});
  };
  const open = () => (installer && device === "android" ? install() : dialog.current!.showModal());

  if (!device) return null;
  const steps = (kind: "ios" | "android") => (
    <section>
      <h3>{kind === "ios" ? "iPhone" : "Android"}</h3>
      <ol>{i[kind].map((s) => <li key={s}>{s}</li>)}</ol>
    </section>
  );
  return (
    <>
      {place === "corner" ? (
        <button className="install-corner" onClick={open}><Icon />{i.button}</button>
      ) : (
        <div className="install card">
          <img src="/icon-192.png" alt="" width="192" height="192" />
          <p><strong>{i.title}</strong>{i.text}</p>
          <button className="install-go" onClick={open}>{i.go}</button>
          <button className="install-hide" aria-label={i.hide} title={i.hide} onClick={() => { remember(HIDDEN); setDevice(null); }}><Cross /></button>
        </div>
      )}
      <dialog ref={dialog} className="install-how" data-device={device} aria-labelledby={`install-${place}`} onClick={(e) => e.target === dialog.current && dialog.current.close()}>
        <div>
          <h2 id={`install-${place}`}>{i.title}</h2>
          <button className="install-hide" autoFocus aria-label={i.close} onClick={() => dialog.current!.close()}><Cross /></button>
          <div className="install-ways">
            {device === "computer" && <p className="install-qr"><img src="/qr.svg" alt="constant-lift-chi.vercel.app" width="290" height="290" />{i.qr}</p>}
            {device !== "android" && steps("ios")}
            {device !== "ios" && steps("android")}
          </div>
          {device === "computer" && installer && <p className="install-here">{i.here}<button className="install-go" onClick={install}>{i.goHere}</button></p>}
        </div>
      </dialog>
    </>
  );
}

const Icon = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" /><path d="M12 7v7M9 11.5l3 3 3-3" />
  </svg>
);

const Cross = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg>
);
