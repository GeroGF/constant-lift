// Fechas del calendario, siempre en la hora local de quien lo mira.
export type Day = { key: string; date: Date; inMonth: boolean };

const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const monthKey = (d: Date) => dayKey(d).slice(0, 7);
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Las semanas de un mes, de lunes a domingo, con los días vecinos que las completan. */
export function monthGrid(month: string): Day[][] {
  const [year, m] = month.split("-").map(Number);
  const first = new Date(year, m - 1, 1);
  const last = new Date(year, m, 0);
  let cursor = addDays(first, -((first.getDay() + 6) % 7));
  const weeks: Day[][] = [];
  while (cursor <= last) {
    weeks.push(
      Array.from({ length: 7 }, (_, i) => {
        const date = addDays(cursor, i);
        return { key: dayKey(date), date, inMonth: date.getMonth() === m - 1 };
      }),
    );
    cursor = addDays(cursor, 7);
  }
  return weeks;
}

/** Todos los meses entre dos fechas, del más reciente al más antiguo. */
export function monthsBetween(from: Date, to: Date) {
  const months: string[] = [];
  for (let d = new Date(to.getFullYear(), to.getMonth(), 1); monthKey(d) >= monthKey(from); d = new Date(d.getFullYear(), d.getMonth() - 1, 1)) {
    months.push(monthKey(d));
  }
  return months;
}

/** Días de un parón a partir del momento en que dejó de ser un descanso normal. */
export function gapDays(from: Date, to: Date, alertDay: number) {
  const days: string[] = [];
  for (let d = addDays(from, alertDay); dayKey(d) < dayKey(to); d = addDays(d, 1)) days.push(dayKey(d));
  return days;
}
