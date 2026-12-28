// Los pesos que hay en el gimnasio de cada persona, aprendidos de los que ya ha usado.
import type { HevyWorkout } from "./hevy";

export type Unit = "kg" | "lb";
export const LB = 0.45359237;
/** Con qué se hace un ejercicio, por su nombre en cualquiera de los seis idiomas. */
export const GEAR = {
  machine: /machine|cable|pulldown|pushdown|smith|máquina|polea|poulie|maschine|kabel|macchina|cavo|cavi|polia|leg press/i,
  dumbbell: /dumbbell|goblet|mancuerna|haltère|kurzhantel|manubri|halter/i,
  barbell: /barbell|barra|barre|langhantel|bilanciere/i,
} as const;
type Kind = "barbell" | "dumbbell" | "machine" | "other";
// En la máquina Smith se cargan discos, como en una barra.
const kindOf = (title: string): Kind =>
  /smith/i.test(title) || GEAR.barbell.test(title) ? "barbell" : GEAR.dumbbell.test(title) ? "dumbbell" : GEAR.machine.test(title) ? "machine" : "other";

/** El salto normal entre un peso y el siguiente, cuando aún no se sabe el del gimnasio. */
function usualStep(kind: Kind, at: number, unit: Unit) {
  if (unit === "lb") return kind === "barbell" ? 5 : kind === "dumbbell" ? (at < 20 ? 2.5 : 5) : kind === "machine" ? (at < 50 ? 5 : 10) : at < 40 ? 2.5 : 5;
  if (kind === "barbell") return 2.5;
  // Hay mancuernas de 2 en 2 (18, 20, 22) y de 2,5 en 2,5 (17,5, 20, 22,5).
  if (kind === "dumbbell") return at < 10 ? 1 : at % 2 === 0 ? 2 : at % 2.5 === 0 ? 2.5 : 2;
  if (kind === "machine") return at < 25 ? 2.5 : 5;
  return at < 20 ? 1 : 2.5;
}

export type Gym = {
  /** El siguiente peso que hay. */
  up: (e: Lift, kg: number) => number;
  /** Un `cut` por ciento menos, en un peso que hay. Con `near`, el más cercano; si no, el de debajo. */
  down: (e: Lift, kg: number, cut: number, near?: boolean) => number;
};
type Lift = { title: string; exercise_template_id: string };

export function learnGym(workouts: HevyWorkout[], unit: Unit): Gym {
  const to = (kg: number) => {
    const n = Math.round((unit === "lb" ? kg / LB : kg) * 100) / 100;
    // Hevy guarda kilos: 105 libras vuelven como 105,02, y ese error iría creciendo.
    const near = Math.round(n * 4) / 4;
    return Math.abs(n - near) < 0.07 ? near : n;
  };
  const back = (n: number) => Math.round((unit === "lb" ? n * LB : n) * 100) / 100;
  const used = new Map<string, Set<number>>();
  // Las mancuernas son las mismas para todos los ejercicios. Cada máquina tiene sus placas.
  const keyOf = (e: Lift) => (kindOf(e.title) === "dumbbell" ? "dumbbell" : e.exercise_template_id);
  for (const e of workouts.flatMap((w) => w.exercises)) {
    const set = used.get(keyOf(e)) ?? new Set<number>();
    for (const s of e.sets) if (s.weight_kg) set.add(to(s.weight_kg));
    used.set(keyOf(e), set);
  }

  function stepAt(e: Lift, at: number) {
    const kind = kindOf(e.title);
    const usual = usualStep(kind, at, unit);
    const near = [...(used.get(keyOf(e)) ?? [])].filter((n) => n >= at * 0.6 && n <= at * 1.5).sort((a, b) => a - b);
    if (near.length < 3) return usual;
    // El salto que más se repite. Uno mucho mayor es que se saltó pesos, no que no los haya.
    const count = new Map<number, number>();
    for (let i = 1; i < near.length; i++) {
      const gap = Math.round((near[i] - near[i - 1]) * 100) / 100;
      count.set(gap, (count.get(gap) ?? 0) + 1);
    }
    const [gap] = [...count].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
    return gap >= 0.5 && gap <= (kind === "barbell" || kind === "other" ? usual : usual * 2) ? gap : usual;
  }

  return {
    up(e, kg) {
      const at = to(kg);
      const next = at + stepAt(e, at);
      const between = [...(used.get(keyOf(e)) ?? [])].filter((n) => n > at + 0.4 && n < next);
      return back(Math.min(next, ...between));
    },
    down(e, kg, cut, near) {
      if (cut <= 0) return kg;
      const at = to(kg);
      const step = stepAt(e, at);
      const target = (at * (100 - cut)) / 100;
      const kind = kindOf(e.title);
      const jumps = (at - target) / step;
      const count = near || kind === "dumbbell" || kind === "machine" ? Math.max(1, Math.round(jumps)) : Math.ceil(jumps - 1e-6);
      const low = at - count * step;
      // Con pesos muy bajos no hay escalón más pequeño, y una barra vacía ya pesa 20.
      const least = kind === "barbell" ? Math.min(at, unit === "lb" ? 45 : 20) : Math.min(at, step);
      return Math.min(kg, back(Math.max(least, low)));
    },
  };
}
