"use client";

import { useState } from "react";
import { cleanNote, NOTE_MAX, type Note } from "@/lib/note";
import { useLang } from "./lang";

/** Escribir el mensaje. Una vez guardado no queda ni rastro: la gracia es olvidarlo. */
export function NoteCard({ note, onNote, onCancel, today, weeks, saved }: { note: Note | null; onNote: (n: Note) => void; onCancel: () => void; today: string; weeks: number; saved: boolean }) {
  const { t } = useLang();
  const n = t.note;
  const [text, setText] = useState(note?.text ?? "");
  return (
    <section id="note" className="card pad note-card" aria-labelledby="note-title">
      <h2 id="note-title">{n.title}</h2>
      <p>{n.ask}</p>
      <form onSubmit={(e) => {
        e.preventDefault();
        const clean = cleanNote(text);
        if (clean) onNote({ text: clean, date: today, weeks });
      }}>
        <textarea required rows={2} maxLength={NOTE_MAX} value={text} placeholder={n.placeholder} aria-label={n.title} onChange={(e) => setText(e.target.value)} />
        <div className="note-buttons">
          <button className="button">{n.save}</button>
          {note && <button type="button" className="text-button" onClick={onCancel}>{t.trip.cancel}</button>}
          <span className="muted">{text.length}/{NOTE_MAX}</span>
        </div>
      </form>
      <small>{saved ? n.where : n.local}</small>
    </section>
  );
}

/** El mensaje, de vuelta el día que hace falta. Solo entonces se puede cambiar o borrar. */
export function NoteBack({ note, onEdit, onRemove }: { note: Note; onEdit: () => void; onRemove: () => void }) {
  const { t, f } = useLang();
  return (
    <blockquote className="note">
      <footer>{t.note.from(f.shortDay(new Date(`${note.date}T12:00`)), note.weeks)}</footer>
      <p>{note.text}</p>
      <div>
        <button className="text-button" onClick={onEdit}>{t.note.edit}</button>
        <button className="text-button" onClick={onRemove}>{t.note.remove}</button>
      </div>
    </blockquote>
  );
}
