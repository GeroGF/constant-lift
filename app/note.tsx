"use client";

import { useState } from "react";
import { cleanNote, NOTE_MAX, type Note } from "@/lib/note";
import { useLang } from "./lang";
import { LetterStage, Paper } from "./letter";

/** Escribir la carta. Al guardarla se mete en su sobre y no queda ni rastro: la gracia es olvidarla. */
export function NoteCard({ onNote, onLater, today, weeks, saved }: {
  onNote: (n: Note) => void;
  /** Solo al volver, cuando ya había otra carta: se puede dejar para otro día. */
  onLater?: () => void;
  today: string; weeks: number; saved: boolean;
}) {
  const { t } = useLang();
  const n = t.note;
  const [text, setText] = useState("");
  const [ready, setReady] = useState<Note | null>(null);
  return (
    <section id="note" className="note-card" aria-labelledby="note-title">
      <form onSubmit={(e) => {
        e.preventDefault();
        const clean = cleanNote(text);
        if (clean) setReady({ text: clean, date: today, weeks });
      }}>
        <Paper date={today} weeks={weeks}>
          <textarea className="paper-text" required maxLength={NOTE_MAX} value={text} placeholder={n.placeholder} aria-labelledby="note-title" onChange={(e) => setText(e.target.value)} />
        </Paper>
        <div className="note-side">
          <h2 id="note-title">{onLater ? n.again : n.title}</h2>
          <p>{onLater ? n.againAsk : n.ask}</p>
          <div className="note-buttons">
            <button className="button">{n.save}</button>
            {onLater && <button type="button" className="text-button" onClick={onLater}>{n.later}</button>}
            <span className="muted">{text.length}/{NOTE_MAX}</span>
          </div>
          <small>{saved ? n.where : n.local}</small>
        </div>
      </form>
      {ready && <LetterStage mode="seal" note={ready} onClose={() => onNote(ready)} />}
    </section>
  );
}
