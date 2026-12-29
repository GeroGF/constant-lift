"use client";

import { useEffect, useRef } from "react";
import { COATS, type Progress } from "@/lib/band";
import { catImage, coatImage } from "@/lib/pose";
import { Confetti } from "./confetti";
import { useLang } from "./lang";

/** Subir de cinta, estrenar color o llegar con mucho entrenado de antes. */
export type Rise = "band" | "coat" | "veteran";

/** La enhorabuena por subir, como la de los trofeos pero sin peana. */
export function LevelStage({ rise, progress, onClose, onSee }: { rise: Rise; progress: Progress; onClose: () => void; onSee?: () => void }) {
  const { t } = useLang();
  const b = t.band;
  const { band, coat, weeks, of, discs } = progress;
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
  }, []);
  const name = b.names[band][0].toLowerCase() + b.names[band].slice(1);
  const title = rise === "band" ? b.names[band] : rise === "coat" ? b.ruperts[coat] : `${b.ruperts[coat]}, ${name}`;
  const why = rise === "band" ? b.nextIn(of - discs) : rise === "coat" ? b.forever : `${b.earned(Math.floor(weeks))} ${coat === COATS.at(-1) ? b.lastCoat : b.keepGoing}`;
  const layer = coatImage("double", coat);
  return (
    <dialog ref={ref} className="stage-card level" data-party="" aria-labelledby="level-name" onClose={onClose} onClick={(e) => !(e.target as HTMLElement).closest("button") && ref.current!.close()}>
      <Confetti />
      <div>
        <p className="cheer">{rise === "veteran" ? b.wow : t.trophies.cheer}</p>
        {rise === "band"
          ? <span className="piece belt"><img src={`/headbands/${band}.webp`} alt="" width="320" height="118" /></span>
          : <span className="piece cat-piece"><img src={catImage("double", band)} alt="" width="720" height="650" />{layer && <img src={layer} alt="" width="720" height="650" />}</span>}
        <h2 id="level-name">{title}</h2>
        <p className="why">{why}</p>
        <button className="button" autoFocus onClick={() => { onSee?.(); ref.current!.close(); }}>{onSee ? b.see : t.trophies.close}</button>
      </div>
    </dialog>
  );
}
