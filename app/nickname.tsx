"use client";

import { useEffect, useRef } from "react";
import { rarityOf, type Nickname } from "@/lib/nickname";
import { ShareButton } from "./band";
import { Confetti } from "./confetti";
import { useLang } from "./lang";
import type { Card } from "./share";

/** El mote escrito: "Jefazo Patas de Jamón Madrugador". */
export function useNickname(n: Nickname | null) {
  const s = useLang().t.nick;
  return n ? [s.ranks[n.rank], s.bodies[n.body], n.habit && s.habits[n.habit][0]].filter(Boolean).join(" ") : "";
}

/** Rupert presenta su mote del mes y cuenta de dónde sale. Al estrenarlo, con confeti. */
export function NicknameStage({ nickname, party = false, card, onClose }: { nickname: Nickname; party?: boolean; card: Card | null; onClose: () => void }) {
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
        <p className="cheer">{party ? s.fresh : s.title}</p>
        <span className="piece"><img className="art" src="/rupert.webp" width="900" height="939" alt="" /></span>
        <div className="plinth">
          <div className="brass" data-rarity={rarity}>
            <h2 id="nick-name">{name}</h2>
            <p><strong>{s.rarity[rarity]}</strong> {f.month(new Date(`${nickname.month}-15T12:00`))}</p>
          </div>
        </div>
        <ul className="why">
          {nickname.of > 0 && <li>{s.met(nickname.met, nickname.of)}</li>}
          <li>{s.most(t.kinds[nickname.body])}</li>
          {nickname.habit && <li>{s.habits[nickname.habit][1]}</li>}
          <li>{s.next}</li>
        </ul>
        {card && <ShareButton card={card} label={s.share} />}
        <button className="text-button" onClick={() => ref.current!.close()}>{t.trophies.close}</button>
      </div>
    </dialog>
  );
}
