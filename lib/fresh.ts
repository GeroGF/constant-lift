// Ejercicios que la persona no ha hecho nunca, para los músculos que no entrena.
import type { ExerciseTemplate, HevyWorkout } from "./hevy";
import { mainMuscle } from "./muscles";

type Gear = "machine" | "dumbbell" | "barbell";
/** Conocidos y fáciles de empezar, con el código y el nombre que tienen en Hevy. El primero es el más sencillo. */
export const KNOWN: Record<string, [id: string, title: string, gear: Gear][]> = {
  Chest: [["7EB3F7C3", "Chest Press (Machine)", "machine"], ["3601968B", "Bench Press (Dumbbell)", "dumbbell"], ["79D0BB3A", "Bench Press (Barbell)", "barbell"], ["78683336", "Chest Fly (Machine)", "machine"]],
  Shoulders: [["422B08F1", "Lateral Raise (Dumbbell)", "dumbbell"], ["9237BAD1", "Seated Shoulder Press (Machine)", "machine"], ["878CD1D0", "Shoulder Press (Dumbbell)", "dumbbell"], ["7B8D84E8", "Overhead Press (Barbell)", "barbell"]],
  Triceps: [["93A552C6", "Triceps Pushdown", "machine"], ["94B7239B", "Triceps Rope Pushdown", "machine"], ["3765684D", "Triceps Extension (Dumbbell)", "dumbbell"], ["21310F5F", "Triceps Extension (Cable)", "machine"]],
  Back: [["6A6C31A5", "Lat Pulldown (Cable)", "machine"], ["1DF4A847", "Seated Row (Machine)", "machine"], ["F1E57334", "Dumbbell Row", "dumbbell"], ["55E6546F", "Bent Over Row (Barbell)", "barbell"]],
  Biceps: [["37FCC2BB", "Bicep Curl (Dumbbell)", "dumbbell"], ["7E3BC8B6", "Hammer Curl (Dumbbell)", "dumbbell"], ["A5AC6449", "Bicep Curl (Barbell)", "barbell"], ["36E8F14E", "Hammer Curl (Cable)", "machine"]],
  Quads: [["C7973E0E", "Leg Press (Machine)", "machine"], ["75A4F6C4", "Leg Extension (Machine)", "machine"], ["3D0C7C75", "Goblet Squat", "dumbbell"], ["B537D09F", "Lunge (Dumbbell)", "dumbbell"]],
  Hamstrings: [["11A123F3", "Seated Leg Curl (Machine)", "machine"], ["B8127AD1", "Lying Leg Curl (Machine)", "machine"], ["72CFFAD5", "Romanian Deadlift (Dumbbell)", "dumbbell"], ["2B4B7310", "Romanian Deadlift (Barbell)", "barbell"]],
  Glutes: [["68CE0B9B", "Hip Thrust (Machine)", "machine"], ["D57C2EC7", "Hip Thrust (Barbell)", "barbell"], ["CBA02382", "Glute Kickback (Machine)", "machine"]],
  Calves: [["06745E58", "Standing Calf Raise", "machine"], ["062AB91A", "Seated Calf Raise", "machine"], ["47B9DF13", "Calf Extension (Machine)", "machine"]],
};

/** Con qué entrena, por los nombres de sus ejercicios en cualquiera de los seis idiomas. */
const GEAR: Record<Gear, RegExp> = {
  machine: /machine|cable|pulldown|pushdown|smith|máquina|polea|poulie|maschine|kabel|macchina|cavo|cavi|polia|leg press/i,
  dumbbell: /dumbbell|mancuerna|haltère|kurzhantel|manubri|halter/i,
  barbell: /barbell|barra|barre|langhantel|bilanciere/i,
};

export type Fresh = Record<string, { id: string; title: string }>;

/** Para cada músculo sin ningún ejercicio propio, uno de la lista que exista en su Hevy. */
export function freshFor(workouts: HevyWorkout[], templates: ExerciseTemplate[]): Fresh {
  const byId = new Map(templates.map((t) => [t.id, t]));
  const used = new Map(workouts.flatMap((w) => w.exercises.map((e) => [e.exercise_template_id, e.title] as const)));
  const trained = new Set([...used.keys()].map((id) => mainMuscle(byId.get(id))));
  const titles = [...used.values()].join("\n");
  return Object.fromEntries(Object.entries(KNOWN).flatMap(([muscle, list]) => {
    if (trained.has(muscle)) return [];
    // Hevy puede quitar o cambiar un ejercicio: solo vale si sigue ahí y es de ese músculo.
    const real = list.filter(([id]) => mainMuscle(byId.get(id)) === muscle && !used.has(id));
    // Quien solo entrena con mancuernas no tiene por qué tener una máquina a mano.
    const pick = real.find(([, , gear]) => GEAR[gear].test(titles)) ?? real[0];
    return pick ? [[muscle, { id: pick[0], title: byId.get(pick[0])!.title ?? pick[1] }]] : [];
  }));
}
