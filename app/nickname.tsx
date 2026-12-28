"use client";

import { useEffect, useRef, useState } from "react";
import { rarityOf, type Nickname, type Rarity } from "@/lib/nickname";
import { Confetti } from "./confetti";
import { useLang } from "./lang";

/** El mote escrito: "Jefazo Patas de Jamón Madrugador". */
export function useNickname(n: Nickname | null) {
  const s = useLang().t.nick;
  if (n?.secret) return s.secrets[n.secret][0];
  return n ? [s.ranks[n.rank], s.bodies[n.body][n.name], n.habit && s.habits[n.habit][0]].filter(Boolean).join(" ") : "";
}

/** La etiqueta que cuelga del mote y se mueve, para que apetezca tocarla: abre el diploma. Sin abrirlo, lleva un punto. */
export function Tag({ fresh }: { fresh: boolean }) {
  return (
    <svg viewBox="0 0 60 40" width="60" height="40" aria-hidden="true">
      <path d="M17 3h36a4 4 0 0 1 4 4v26a4 4 0 0 1-4 4H17L3 25V15Z" />
      <circle cx="14" cy="20" r="4" />
      <path className="star" transform={fresh ? "translate(-7 1)" : undefined} d="M38 9.5l3.1 6.700 7.300.9-5.400 5 1.400 7.200L38 25.700l-6.400 3.600 1.400-7.200-5.400-5 7.300-.9Z" />
      {fresh && <g className="bang"><circle cx="58" cy="8" r="10.5" /><path d="M58 3v5.200M58 13v.01" /></g>}
    </svg>
  );
}

const paper = (rarity: Rarity) =>
  Object.fromEntries(["top", "middle", "bottom"].map((part) => [`--${part}-art`, `url("/diploma/${rarity}-${part}.webp")`])) as React.CSSProperties;

/** Un mote ganado, con la racha que se llevaba al acabar su mes. */
export type Earned = { nickname: Nickname; streak: number; day: string; now: boolean };

/** El diploma del mote, que cuenta de dónde sale. Al estrenarlo, con confeti. */
export function NicknameStage({ earned: { nickname, streak, day, now }, party = false, onClose }: { earned: Earned; party?: boolean; onClose: () => void }) {
  const { t, f } = useLang();
  const s = t.nick;
  const name = useNickname(nickname);
  const rarity = rarityOf(nickname);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current!.open) ref.current!.showModal();
  }, []);
  return (
    <dialog ref={ref} className="stage-card nick-stage" data-party={party ? "" : undefined} aria-labelledby="nick-name" onClose={onClose} onClick={(e) => !(e.target as HTMLElement).closest("button") && ref.current!.close()}>
      {party && <Confetti />}
      <div>
        <p className="sr-only">{party ? s.fresh : s.title}</p>
        <div className="diploma" data-tier={rarity} style={paper(rarity)}>
          <div>
            <h2 id="nick-name">{name}</h2>
            <p className="tier"><strong>{nickname.secret ? s.secret : s.rarity[rarity]}</strong> {f.month(new Date(`${nickname.month}-15T12:00`))}</p>
            <time dateTime={day}>{f.dayAndYear(new Date(`${day}T12:00`))}</time>
            <img className="signed" src={`/diploma/${rarity}-signature.webp`} alt="Rupert" width="560" height="256" />
          </div>
        </div>
        <ul className="facts">
          {nickname.secret && <li>{s.secrets[nickname.secret][1]}</li>}
          {nickname.of > 0 && <li>{s.met(nickname.met, nickname.of)}</li>}
          <li>{(nickname.second ? s.also : s.most)(t.kinds[nickname.body])}</li>
          {nickname.habit && !nickname.secret && <li>{s.habits[nickname.habit][1]}</li>}
          {now ? <li>{s.next}</li> : streak > 0 && <li>{streak} {t.streak.weeks(streak)}.</li>}
        </ul>
        <button className="button" autoFocus onClick={() => ref.current!.close()}>{t.trophies.close}</button>
      </div>
    </dialog>
  );
}

const FEW = 4;

/** Todos los motes ganados, colgados en la pared: del más raro al más común. */
export function NicknameWall({ list, onSeen }: { list: Earned[]; /** Se ha visto el de este mes. */ onSeen: () => void }) {
  const { t } = useLang();
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<Earned | null>(null);
  if (list.length === 0) return null;
  return (
    <section className="nick-wall" aria-labelledby="nick-wall-title">
      <header>
        <h2 id="nick-wall-title">{t.nick.box}</h2>
        {!all && list.length > FEW && <button className="text-button" onClick={() => setAll(true)}>{t.nick.all} ({list.length})</button>}
      </header>
      <ul>
        {(all ? list : list.slice(0, FEW)).map((earned) => <li key={earned.nickname.month}><SmallDiploma earned={earned} onOpen={() => setOpen(earned)} /></li>)}
      </ul>
      {open && <NicknameStage earned={open} onClose={() => { if (open.now) onSeen(); setOpen(null); }} />}
    </section>
  );
}

function SmallDiploma({ earned: { nickname, streak }, onOpen }: { earned: Earned; onOpen: () => void }) {
  const { t, f } = useLang();
  const rarity = rarityOf(nickname);
  return (
    <button className="diploma small" data-tier={rarity} style={paper(rarity)} onClick={onOpen}>
      <span>
        <strong>{useNickname(nickname)}</strong>
        <span className="sr-only">, {nickname.secret ? t.nick.secret : t.nick.rarity[rarity]}, </span>
        <span>{f.month(new Date(`${nickname.month}-15T12:00`))}</span>
        {streak > 0 && <span>{streak} {t.streak.weeks(streak)}</span>}
      </span>
    </button>
  );
}
