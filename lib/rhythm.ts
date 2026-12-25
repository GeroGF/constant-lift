const DAY = 86_400_000;
const WINDOW_DAYS = 84; // solo cuentan las 12 semanas anteriores
const MIN_HISTORY_DAYS = 28; // sin 4 semanas de datos no se avisa
const MIN_GAPS = 6;

/**
 * Cuánto se ha alargado un parón, según el límite de cada persona:
 * 0 dentro de lo normal, 1 pasado el límite, 2 el doble y 3 cuatro veces.
 */
export function breakLevel(days: number, limit: number) {
  return days >= limit * 4 ? 3 : days >= limit * 2 ? 2 : days >= limit ? 1 : 0;
}

export type Rhythm = {
  /** Descanso habitual, en días (mediana). */
  usualGap: number;
  /** Días sin entrenar a partir de los cuales ya no es tu descanso normal. */
  limit: number;
};

export type Break = { from: string; to: string; days: number; alertDay: number };

/** Días completos desde una fecha. */
export function daysSince(date: string, now = Date.now()) {
  return Math.max(0, Math.floor((now - Date.parse(date)) / DAY));
}

/** Ordena las fechas y junta las sesiones separadas por menos de 12 horas. */
function sessions(dates: string[]) {
  const times = dates.map((d) => Date.parse(d)).sort((a, b) => a - b);
  return times.filter((t, i) => i === 0 || t - times[i - 1] >= DAY / 2);
}

function percentile(sorted: number[], p: number) {
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * p) - 1)];
}

function rhythmFrom(times: number[], minLimit: number): Rhythm | null {
  if (times.length === 0) return null;
  const last = times[times.length - 1];
  if (last - times[0] < MIN_HISTORY_DAYS * DAY) return null;
  const recent = times.filter((t) => t >= last - WINDOW_DAYS * DAY);
  const gaps = recent.slice(1).map((t, i) => (t - recent[i]) / DAY).sort((a, b) => a - b);
  if (gaps.length < MIN_GAPS) return null;
  // El 90 % de tus descansos son más cortos que p90. Se deja un 50 % de margen
  // para no avisar por un descanso solo un poco más largo de lo normal.
  return {
    usualGap: percentile(gaps, 0.5),
    limit: Math.max(minLimit, Math.ceil(percentile(gaps, 0.9) * 1.5)),
  };
}

/** El ritmo personal. `minLimit` evita avisos exagerados a quien entrena a diario. */
export function getRhythm(dates: string[], minLimit = 4) {
  return rhythmFrom(sessions(dates), minLimit);
}

/**
 * Entrenos por semana en las 8 semanas anteriores al último entreno. Un parón no cuenta
 * como tiempo entrenando: quien iba 4 días y para un mes, al volver sigue yendo 4.
 */
export function weeklyPace(dates: string[]) {
  const real = sessions(dates);
  const rhythm = rhythmFrom(real, 4);
  // Cada parón se queda en un descanso normal, y lo de antes se acerca.
  let skipped = 0;
  const times = real.map((t) => t);
  for (let i = real.length - 2; i >= 0; i--) {
    const gap = (real[i + 1] - real[i]) / DAY;
    if (rhythm && gap >= rhythm.limit) skipped += (gap - rhythm.usualGap) * DAY;
    times[i] = real[i] + skipped;
  }
  if (times.length < 2) return null;
  const last = times[times.length - 1];
  const weeks = Math.min(8, (last - times[0]) / (7 * DAY));
  if (weeks < 4) return null;
  return times.filter((t) => t > last - weeks * 7 * DAY).length / weeks;
}

/** El objetivo semanal: lo que se cumple casi siempre. Ir 3 o 4 veces es ir 3, no fallar la mitad. */
export const goalFrom = (pace: number) => Math.max(1, Math.floor(pace + 0.25));

/**
 * Parones en los que Constant Lift habría avisado. Para cada uno se usa solo lo que
 * se sabía ese día, nunca datos posteriores: así la prueba es honesta.
 */
export function pastBreaks(dates: string[], minLimit = 4): Break[] {
  const times = sessions(dates);
  const breaks: Break[] = [];
  for (let i = 1; i < times.length; i++) {
    const days = Math.floor((times[i] - times[i - 1]) / DAY);
    const rhythm = rhythmFrom(times.slice(0, i), minLimit);
    if (rhythm && days >= rhythm.limit) {
      breaks.push({
        from: new Date(times[i - 1]).toISOString(),
        to: new Date(times[i]).toISOString(),
        days,
        alertDay: rhythm.limit,
      });
    }
  }
  return breaks.reverse();
}
