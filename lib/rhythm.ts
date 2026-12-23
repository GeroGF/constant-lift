const DAY = 86_400_000;

/** Días completos desde el último entreno. */
export function daysSince(date: string, now = Date.now()) {
  return Math.max(0, Math.floor((now - Date.parse(date)) / DAY));
}

/**
 * Entrenos por semana en las 8 semanas anteriores al último entreno.
 * Se cuenta hasta el último entreno, y no hasta hoy, para que un parón
 * no baje tu ritmo normal. Con menos de 4 semanas de datos devuelve null.
 */
export function weeklyPace(dates: string[]) {
  if (dates.length < 2) return null;
  const times = dates.map((d) => Date.parse(d));
  const last = Math.max(...times);
  const weeks = Math.min(8, (last - Math.min(...times)) / (7 * DAY));
  if (weeks < 4) return null;
  const count = times.filter((t) => t > last - weeks * 7 * DAY).length;
  return count / weeks;
}
