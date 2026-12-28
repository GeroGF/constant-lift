"use client";

import { useEffect, useRef, useState } from "react";
import { TROPHIES, type Earned, type Trophy } from "@/lib/trophies";
import type { Rarity } from "@/lib/nickname";
import { Confetti } from "./confetti";
import { useLang } from "./lang";
import { heightOf, TrophyArt } from "./trophy-art";

// Siete por balda, como en una vitrina de verdad: los grandes hacia el centro y los pequeños en alto.
const PIECES: Trophy[] = [
  "ten", "silver", "first", "gold", "back", "diamond", "year",
  "early", "legs", "hundred", "unbroken", "month", "weekend", "night",
  "push", "newyear", "flame", "record", "whole", "many", "pull",
  "fifty", "short", "explorer", "long",
];
const RAISED = new Set<Trophy>(["first", "legs", "weekend", "newyear", "many", "short"]);
const FRAMED: Trophy[] = ["rest", "week", "note"];

/** La vitrina: los trofeos en sus baldas de cristal, las medallas enmarcadas y, en sombra, lo que falta. */
export function Trophies({ earned, nick, rarity, news, onSeen }: { earned: Earned; nick: string; rarity?: Rarity; /** Los que aún no se han tocado. */ news: string[]; onSeen: (id: Trophy) => void }) {
  const { t } = useLang();
  const s = t.trophies;
  const [open, setOpen] = useState<Trophy | null>(null);
  const count = TROPHIES.filter((id) => earned[id]).length;

  const item = (id: Trophy) => {
    const won = earned[id];
    return (
      <li key={id} data-trophy={id} data-locked={won ? undefined : ""} data-rise={RAISED.has(id) ? "" : undefined} style={{ "--h": `${heightOf(id)}rem` } as React.CSSProperties}>
        <button onClick={() => { setOpen(id); onSeen(id); }}>
          <span className="piece">
            <TrophyArt id={id} dark={!won} />
            {!won && <b aria-hidden="true">?</b>}
            {won && news.includes(id) && <i className="new-dot" aria-hidden="true">!</i>}
          </span>
          <span className="tag">
            <span className="sr-only">{won && news.includes(id) && `${s.fresh}: `}{won ? s.list[id][0] : s.unknown}</span>
            {won && won.times > 1 && <em aria-label={s.times(won.times)}>×{won.times}</em>}
          </span>
        </button>
      </li>
    );
  };

  return (
    <section aria-labelledby="trophies-title" className="trophies">
      <div className="trophies-top">
        <h2 id="trophies-title">{s.title}</h2>
        <p>{s.count(count, TROPHIES.length)}</p>
      </div>
      <div className="case">
        {nick && <p className="brass case-plate" data-rarity={rarity}>{nick}</p>}
        <ul className="shelves">
          {PIECES.map(item)}
          <li className="framed"><ul>{FRAMED.map(item)}</ul></li>
        </ul>
      </div>
      {open && <TrophyStage key={open} id={open} earned={earned} onClose={() => setOpen(null)} />}
    </section>
  );
}

/** Un trofeo de cerca, sobre su balda y con la placa grabada. Recién ganado, cae con confeti. */
export function TrophyStage({ id, earned, party = false, again = false, left = 0, onClose, onSee, onSkip }: { id: Trophy; earned: Earned; party?: boolean; again?: boolean; left?: number; onClose: () => void; onSee?: () => void; onSkip?: () => void }) {
  const { t, f } = useLang();
  const s = t.trophies;
  const ref = useRef<HTMLDialogElement>(null);
  const won = earned[id];
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog ref={ref} className="stage-card" data-party={party ? "" : undefined} aria-labelledby="trophy-name" onClose={onClose} onClick={(e) => !(e.target as HTMLElement).closest("button") && ref.current!.close()}>
      {party && <Confetti />}
      <div data-trophy={id} data-locked={won ? undefined : ""}>
        {party && <p className="cheer">{again ? s.again : s.cheer}</p>}
        <span className="piece">
          <TrophyArt id={id} />
          {!won && <b aria-hidden="true">?</b>}
        </span>
        <div className="plinth">
          <div className="brass">
            <h2 id="trophy-name">{won ? s.list[id][0] : s.unknown}</h2>
            {won?.first && <p>{f.fullDay(new Date(`${won.first}T12:00`))}{won.times > 1 && ` ×${won.times}`}</p>}
          </div>
        </div>
        <p className="why">{won ? s.list[id][1] : `${s.hint} ${s.list[id][1]}`}</p>
        <button className="button" autoFocus onClick={() => { if (!left) onSee?.(); ref.current!.close(); }}>{left ? s.more : onSee ? s.see : s.close}</button>
        {left > 0 && <button className="text-button" onClick={onSkip}>{t.tour.skip}</button>}
      </div>
    </dialog>
  );
}
