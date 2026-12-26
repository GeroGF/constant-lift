// Una carta de la persona para sí misma: se escribe cuando va bien y vuelve cuando falta.
export const NOTE_MAX = 140;
/** Las que se guardan ya leídas. Con más, se van las más viejas. */
export const LETTERS_MAX = 60;
export type Note = {
  text: string;
  date: string;
  weeks: number;
  /** El último día que se leyó. */
  read?: string;
  /** Al volver no quiso escribir otra: no se le pregunta más por esta. */
  asked?: true;
};

export const cleanNote = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, NOTE_MAX);

const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

function readNote(n: Partial<Note> | null): Note | null {
    const text = typeof n?.text === "string" ? cleanNote(n.text) : "";
  if (!n || !text || !isDay(n.date) || !Number.isInteger(n.weeks) || n.weeks! < 0 || n.weeks! >= 10_000) return null;
  return { text, date: n.date, weeks: n.weeks!, ...(isDay(n.read) && { read: n.read }), ...(n.asked === true && { asked: true as const }) };
}

export function parseNote(raw: string | null): Note | null {
  try {
    return readNote(JSON.parse(raw ?? "null"));
  } catch {
    return null;
  }
}

/** Las cartas ya leídas, de la más vieja a la más nueva. */
export function parseLetters(raw: string | null): Note[] {
  try {
    const list = JSON.parse(raw ?? "[]");
    return Array.isArray(list) ? list.map(readNote).filter((n) => n !== null).slice(-LETTERS_MAX) : [];
  } catch {
    return [];
  }
}

/** Ya se leyó y se ha vuelto a entrenar: es buen momento para escribir otra. */
export const wantsAnother = (note: Note | null, lastDay: string) => Boolean(note?.read && !note.asked && lastDay >= note.read);
