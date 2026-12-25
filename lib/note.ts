// Un mensaje de la persona para sí misma: se escribe cuando va bien y vuelve cuando falta.
export const NOTE_MAX = 140;
export type Note = { text: string; date: string; weeks: number };

export const cleanNote = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, NOTE_MAX);

export function parseNote(raw: string | null): Note | null {
  try {
    const n = JSON.parse(raw ?? "null");
    const text = typeof n?.text === "string" ? cleanNote(n.text) : "";
    const ok = text && typeof n.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(n.date) && Number.isInteger(n.weeks) && n.weeks >= 0 && n.weeks < 10_000;
    return ok ? { text, date: n.date, weeks: n.weeks } : null;
  } catch {
    return null;
  }
}
