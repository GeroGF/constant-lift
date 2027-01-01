// La sesión fácil que se guarda en Hevy: la pide la persona desde la página o la deja el aviso diario.
import { assistedIds, forHevy, planComeback, forReturn, type Unit } from "./comeback";
import { learnGym } from "./gym";
import { saveRoutine, type ExerciseTemplate, type HevyWorkout } from "./hevy";
import { MESSAGES, type Lang } from "./i18n";
import { learnedCut, lessons } from "./lesson";
import { sortWorkouts, type Kind } from "./muscles";
import { RECENT } from "./next";

// El francés separa los dos puntos con un espacio especial que Hevy podría cambiar.
const plain = (text: string) => text.replace(/\s+/g, " ").trim();
const startsLike = (title: string, starts: string[]) => starts.some((s) => plain(title).startsWith(plain(s)));
/** Reconoce nuestras rutinas por el principio del título, en cualquiera de los idiomas. */
export const isEasyTitle = (title: string) => startsLike(title, Object.values(MESSAGES).map((t) => t.session.routineTitle("")));
export const isNextTitle = (title: string) => startsLike(title, Object.values(MESSAGES).map((t) => t.next.routineTitle("")));

/** Lo que hay guardado en Hevy para este parón. */
export type EasySaved = {
  /** El último entreno cuando se guardó: si entrena, deja de valer. */
  after: string;
  workout: string;
  cut: number;
  unit: Unit;
  kind: Kind;
  title: string;
  routine: string | null;
  /** La dejó el aviso, así que puede ponerla al día. Lo que elige la persona no se cambia. */
  auto: boolean;
};

/** Devuelve el id y el título de la rutina, o nada si no hay ejercicios que guardar. */
export async function saveEasy(token: string, known: string | null | undefined, lang: Lang, what: { workout: HevyWorkout; cut: number; unit: Unit; templates: ExerciseTemplate[]; history: HevyWorkout[] }) {
  const text = MESSAGES[lang].session;
  const plan = planComeback(what.workout, what.cut, what.unit, assistedIds(what.templates), learnGym(what.history.slice(0, RECENT), what.unit), what.history.slice(0, RECENT));
  if (plan.length === 0) return null;
  const title = text.routineTitle(what.workout.title).slice(0, 100);
  const id = await saveRoutine(token, known, {
    title,
    notes: text.routineNotes(what.cut),
    exercises: forHevy(plan),
  }, isEasyTitle);
  return { id, title };
}

/** La que propone la página al abrirla: el último entreno y el peso que le toca tras estos días. */
export function suggestEasy(workouts: HevyWorkout[], templates: ExerciseTemplate[], daysOff: number) {
  const { kinds } = sortWorkouts(workouts, templates);
  const workout = forReturn(workouts, kinds)[0];
  if (!workout) return null;
  return { workout, cut: learnedCut(lessons(workouts, [...assistedIds(templates)]), daysOff), kind: kinds[workout.id] ?? ("mixed" as const) };
}

export function parseEasy(v: unknown): EasySaved | null {
  const e = v as EasySaved | null;
  return e && typeof e === "object" && typeof e.after === "string" && typeof e.workout === "string" && typeof e.cut === "number" && typeof e.title === "string" ? e : null;
}
