"use client";

import { useEffect, useRef } from "react";
import { rarityOf, type Nickname } from "@/lib/nickname";
import { Confetti } from "./confetti";
import { useLang } from "./lang";

/** El mote escrito: "Jefazo Patas de Jamón Madrugador". */
export function useNickname(n: Nickname | null) {
  const s = useLang().t.nick;
  return n ? [s.ranks[n.rank], s.bodies[n.body], n.habit && s.habits[n.habit][0]].filter(Boolean).join(" ") : "";
}

/** Rupert entrega su mote del mes en un diploma, que cuenta de dónde sale. Al estrenarlo, con confeti. */
export function NicknameStage({ nickname, day, party = false, onClose }: { nickname: Nickname; day: string; party?: boolean; onClose: () => void }) {
  const { t, f } = useLang();
  const s = t.nick;
  const name = useNickname(nickname);
  const rarity = rarityOf(nickname);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current!.open) ref.current!.showModal();
  }, []);
  const paper = Object.fromEntries(["top", "middle", "bottom"].map((part) => [`--${part}-art`, `url("/diploma/${rarity}-${part}.webp")`]));
  return (
    <dialog ref={ref} className="stage-card nick-stage" data-party={party ? "" : undefined} aria-labelledby="nick-name" onClose={onClose} onClick={(e) => !(e.target as HTMLElement).closest("button") && ref.current!.close()}>
      {party && <Confetti />}
      <div>
        <p className="sr-only">{party ? s.fresh : s.title}</p>
        <div className="diploma" data-tier={rarity} style={paper as React.CSSProperties}>
          <div>
            <h2 id="nick-name">{name}</h2>
            <p className="tier"><strong>{s.rarity[rarity]}</strong> {f.month(new Date(`${nickname.month}-15T12:00`))}</p>
            <ul>
              {nickname.of > 0 && <li>{s.met(nickname.met, nickname.of)}</li>}
              <li>{s.most(t.kinds[nickname.body])}</li>
              {nickname.habit && <li>{s.habits[nickname.habit][1]}</li>}
              <li>{s.next}</li>
            </ul>
            <time dateTime={day}>{f.dayAndYear(new Date(`${day}T12:00`))}</time>
            <img className="signed" src={`/diploma/${rarity}-signature.webp`} alt="Rupert" width="560" height="256" />
          </div>
        </div>
        <button className="button" autoFocus onClick={() => ref.current!.close()}>{t.trophies.close}</button>
      </div>
    </dialog>
  );
}
