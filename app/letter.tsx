"use client";

import { useEffect, useRef, useState } from "react";
import type { Note } from "@/lib/note";
import { useLang } from "./lang";

/** La hoja de papel. El texto cae justo encima de las rayas dibujadas. */
export function Paper({ date, weeks, children }: { date: string; weeks: number; children: React.ReactNode }) {
  const { t, f } = useLang();
  return (
    <div className="paper">
      <p className="paper-from">{t.note.from(f.shortDay(new Date(`${date}T12:00`)), weeks)}</p>
      {children}
    </div>
  );
}

/** El sobre cerrado, junto a Rupert. Sin texto a la vista: que apetezca abrirlo. */
export function Envelope({ onOpen }: { onOpen: () => void }) {
  const { t } = useLang();
  return (
    <button className="envelope" aria-label={`${t.note.got} ${t.note.open}`} onClick={onOpen}>
      <img src="/letter/closed.webp" alt="" width="792" height="460" />
      <img className="stamp" src="/letter/stamp.webp" alt="" width="242" height="300" />
    </button>
  );
}

/** Las cartas ya leídas, con el sobre abierto, debajo de la vitrina. */
export function LetterBox({ letters, onRemove }: { letters: Note[]; onRemove: (letter: Note) => void }) {
  const { t, f } = useLang();
  const [open, setOpen] = useState<Note | null>(null);
  if (letters.length === 0) return null;
  return (
    <section className="letters" aria-labelledby="letters-title">
      <h2 id="letters-title">{t.note.box}</h2>
      <p className="muted">{t.note.boxText}</p>
      <ul>
        {[...letters].reverse().map((letter, i) => (
          <li key={`${letter.date}-${i}`}>
            <button onClick={() => setOpen(letter)}>
              <img src="/letter/opened.webp" alt="" width="400" height="395" />
              <time dateTime={letter.date}>{f.dayAndYear(new Date(`${letter.date}T12:00`))}</time>
            </button>
          </li>
        ))}
      </ul>
      {open && <LetterStage mode="old" note={open} onClose={() => setOpen(null)} onRemove={() => {
        setOpen(null);
        onRemove(open);
      }} />}
    </section>
  );
}

/*
 * Los pasos del sobre: 0 cerrado, 1 sin sello, 2 solapa a medias, 3 solapa abierta, 4 carta fuera y 5 solo la carta.
 * Al leer va de 0 a 5; al guardar, al revés. Cada paso dice cuánto espera antes de llegar.
 */
type Steps = readonly (readonly [step: number, wait: number])[];
const OPENING: Steps = [[2, 0], [3, 170], [4, 230], [5, 850]];
const SEALING: Steps = [[4, 350], [3, 550], [2, 800], [1, 190], [0, 260]];
/** Grados a partir de los que la solapa ya se abre sola si se suelta. */
const ENOUGH = 75;

/**
 * El sobre a toda pantalla. `read`: se abre tirando de la solapa. `seal`: la carta se mete dentro.
 * `old`: una ya leída, que se enseña directamente.
 */
export function LetterStage({ mode, note, onOpened, onSession, onRemove, onClose }: { mode: "read" | "seal" | "old"; note: Note; onOpened?: () => void; onSession?: () => void; onRemove?: () => void; onClose: () => void }) {
  const { t } = useLang();
  const ref = useRef<HTMLDialogElement>(null);
  const post = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pull = useRef<{ y: number; angle: number } | null>(null);
  const [taps, setTaps] = useState(0);
  const [step, setStep] = useState(mode === "read" ? 0 : 5);
  const [sure, setSure] = useState(false);

  function play(steps: Steps) {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let at = 0;
    for (const [next, wait] of steps) {
      at += still ? 0 : wait;
      timers.current.push(setTimeout(() => setStep(next), at));
    }
    return at;
  }

  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    const list = timers.current;
    if (mode === "seal") {
      const end = play(SEALING);
      list.push(setTimeout(() => dialog.close(), end + 1100));
    }
    return () => list.splice(0).forEach(clearTimeout);
  }, [mode]);

  /** La solapa sigue al dedo: hasta 90 grados se ve por fuera y, desde ahí, por dentro. */
  function lift(angle: number | null) {
    const { style, dataset } = post.current!;
    if (angle === null) {
      delete dataset.pulling;
      style.removeProperty("--lid");
      style.removeProperty("--open");
      return;
    }
    dataset.pulling = "";
    style.setProperty("--lid", `${Math.min(angle, 90)}deg`);
    style.setProperty("--open", `${Math.max(angle, 90) - 180}deg`);
  }

  function open() {
    if (step !== 0 || timers.current.length > 0) return;
    pull.current = null;
    lift(null);
    play(OPENING);
    onOpened?.();
  }

  const closed = mode === "read" && step === 0;
  return (
    <dialog
      ref={ref}
      className="letter-stage"
      data-step={step}
      data-mode={mode}
      aria-label={t.note.title}
      onClose={onClose}
      onClick={(e) => !(e.target as HTMLElement).closest("button, .post") && ref.current!.close()}
    >
      <div
        ref={post}
        className="post"
        onPointerDown={(e) => {
          if (!closed) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          pull.current = { y: e.clientY, angle: 0 };
        }}
        onPointerMove={(e) => {
          if (!closed || !pull.current) return;
          const height = post.current!.offsetWidth * 0.62;
          const angle = Math.min(Math.max(((pull.current.y - e.clientY) / height) * 180, 0), 180);
          pull.current.angle = angle;
          lift(angle);
          if (angle > 150) open();
        }}
        onPointerUp={() => {
          if (!pull.current) return;
          const { angle } = pull.current;
          pull.current = null;
          // Quien no puede arrastrar, la abre tocándola dos veces.
          const tapped = angle < 4;
          if (angle >= ENOUGH || (tapped && taps > 0)) return open();
          if (tapped) setTaps(taps + 1);
          lift(null);
        }}
        onPointerCancel={() => {
          pull.current = null;
          lift(null);
        }}
      >
        <img className="env" src="/letter/back.webp" alt="" draggable={false} />
        <img className="env flap-open" src="/letter/flap-open.webp" alt="" draggable={false} />
        <div className="slot" aria-hidden={closed || undefined}>
          <Paper date={note.date} weeks={note.weeks}><p className="paper-text">{note.text}</p></Paper>
        </div>
        <img className="env" src="/letter/front.webp" alt="" draggable={false} />
        <img className="env stamp" src="/letter/stamp.webp" alt="" draggable={false} />
        <div className="lid">
          <img src="/letter/flap.webp" alt="" draggable={false} />
          {closed
            ? <button className="seal" autoFocus aria-label={t.note.open} onClick={(e) => e.detail === 0 && open()}><img src="/letter/seal.webp" alt="" draggable={false} /></button>
            : <span className="seal"><img src="/letter/seal.webp" alt="" draggable={false} /></span>}
        </div>
        {/* Solo una flecha. Con palabras, si alguien la toca y no tira de ella. */}
        {closed && <p className="pull-hint">{taps > 0 && t.note.pull}</p>}
      </div>
      {mode !== "seal" && (
        <div className="letter-buttons" inert={step !== 5}>
          {onSession && <button className="button" onClick={onSession}>{t.replies.easy}</button>}
          <button className={onSession ? "text-button" : "button"} onClick={() => ref.current!.close()}>{t.trophies.close}</button>
          {onRemove && <button className="button danger" onClick={() => (sure ? onRemove() : setSure(true))}>{sure ? t.note.sure : t.note.remove}</button>}
        </div>
      )}
    </dialog>
  );
}
